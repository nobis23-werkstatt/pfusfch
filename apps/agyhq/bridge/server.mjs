import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AuthRateLimiter,
  appendAuditEntryMut,
  auditPromptCacheHygiene,
  evaluateCommandSafety,
  generateAdminToken,
  verifyAdminToken,
  verifyAuditChain,
} from "./security.mjs";
import {
  callConversationService,
  listBrainArtifacts,
  readBrainArtifactContent,
  readBrainTranscript,
  resolveLsConfig,
  searchBrainArtifacts,
} from "./lsClient.mjs";
import { renderQrSvg, renderQrTerminal } from "./qr.mjs";
import {
  DEFAULT_BLUEPRINTS,
  executeBatchConversationAction,
  renderBlueprintPrompt,
} from "./blueprints.mjs";
import { runEmbeddedBfsExploration } from "../oracle/pixel-hq-oracle.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(APP_ROOT, "dist");
const RUNTIME_FILE = path.join(APP_ROOT, ".agyhq-runtime.json");
const ADMIN_STATE_FILE = path.join(APP_ROOT, ".agyhq-admin-state.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
};

export function createDefaultAdminState() {
  return {
    adminToken: process.env.AGYHQ_ADMIN_TOKEN || generateAdminToken(),
    lockdown: { active: false, reason: "", updatedAt: null },
    policies: {
      defaultModel: "pro",
      toolExecutionPolicy: "proceed-in-sandbox",
      sandboxEnabled: true,
      internetAccessPolicy: "ask",
      nonWorkspaceFileAccess: "deny",
      cacheHygieneStrict: true,
      commandAllowlist: [
        "git status",
        "git diff",
        "git log",
        "npm test",
        "node --test",
        "vitest run",
      ],
      commandDenylist: ["rm -rf /", "Format-Volume", "git push --force"],
      lockedMcpServers: [
        "AbletonMCP",
        "cloudflare_cloudflare",
        "linear_linear",
        "netlify_netlify",
        "werkbank",
        "x-connector",
      ],
    },
    blueprints: structuredClone(DEFAULT_BLUEPRINTS),
    approvals: [
      {
        id: "appr_demo_edge_deploy",
        createdAt: new Date().toISOString(),
        source: "worker-deploy-agent",
        command: "cf deploy --env production",
        riskTier: "ELEVATED_REVIEW",
        reason: "External Cloudflare production deployment requires Admin sign-off",
        status: "PENDING",
      },
    ],
    scheduledPresets: [
      {
        id: "sched_xray_morning",
        title: "Morning Repo-Xray & Test Triage",
        cron: "0 8 * * *",
        model: "flash",
        enabled: true,
        prompt: "Führe repo-xray und die Test-Suite aus und fasse Risiken kurz zusammen.",
      },
      {
        id: "sched_sandbox_heal",
        title: "Nightly Sandbox Self-Heal & Cache Audit",
        cron: "30 2 * * *",
        model: "flash_lite",
        enabled: true,
        prompt: "Prüfe temp/lock Artefakte, Speicher-Headroom und Prompt-Cache-Hygiene.",
      },
    ],
    auditLedger: [],
  };
}

export function loadOrInitAdminState(stateFile = ADMIN_STATE_FILE) {
  if (fs.existsSync(stateFile)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(stateFile, "utf8"));
      const defaults = createDefaultAdminState();
      return {
        ...defaults,
        ...parsed,
        blueprints: Array.isArray(parsed.blueprints) && parsed.blueprints.length
          ? parsed.blueprints
          : defaults.blueprints,
        adminToken: process.env.AGYHQ_ADMIN_TOKEN || parsed.adminToken || generateAdminToken(),
      };
    } catch {
      // recreate clean state below
    }
  }
  const initial = createDefaultAdminState();
  appendAuditEntryMut(initial.auditLedger, {
    actor: "agyhq-bridge",
    action: "BRIDGE_INITIALIZED",
    target: "system",
    detail: { version: "2.0.0" },
  });
  try {
    fs.writeFileSync(stateFile, JSON.stringify(initial, null, 2), { mode: 0o600 });
  } catch {
    // ignore
  }
  return initial;
}

let cachedNetEntry = { expiresAt: 0, port: 0, list: [] };

export function listNetworkAddresses(port) {
  const now = Date.now();
  if (cachedNetEntry.port === port && now < cachedNetEntry.expiresAt) {
    return cachedNetEntry.list;
  }
  const nets = os.networkInterfaces();
  const urls = [];
  for (const [iface, addrs] of Object.entries(nets)) {
    for (const addr of addrs || []) {
      if (addr.family === "IPv4" && !addr.internal) {
        const isTailscale = addr.address.startsWith("100.");
        urls.push({
          iface,
          ip: addr.address,
          kind: isTailscale ? "tailscale" : "lan",
          url: `http://${addr.address}:${port}`,
        });
      }
    }
  }
  cachedNetEntry = { expiresAt: now + 15_000, port, list: urls };
  return urls;
}

function readJsonBody(req, maxBytes = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, statusCode, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, X-AgyHQ-Token, Authorization, X-AgyHQ-Device",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

function extractToken(req, urlObj) {
  const headerToken = req.headers["x-agyhq-token"];
  if (typeof headerToken === "string" && headerToken) return headerToken;
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    return auth.slice(7).trim();
  }
  const queryToken = urlObj.searchParams.get("token");
  if (queryToken) return queryToken;
  return "";
}

export function createAgyHqServer(options = {}) {
  const stateFile = options.stateFile || ADMIN_STATE_FILE;
  const runtimeFile = options.runtimeFile || RUNTIME_FILE;
  const distDir = options.distDir || DIST_DIR;
  const callLs = options.callLs || callConversationService;
  const rateLimiter = new AuthRateLimiter(options.rateLimit || { windowMs: 60_000, maxFailures: 8 });
  const state = loadOrInitAdminState(stateFile);
  const sseClients = new Set();

  // Incremental O(1) audit chain verification cursor
  const initialVerify = verifyAuditChain(state.auditLedger, 0);
  let verifiedCursor = initialVerify.valid ? state.auditLedger.length : 0;
  let auditValidCached = initialVerify.valid;

  // Non-blocking debounced atomic persistence
  let persistTimer = null;
  function schedulePersist() {
    if (persistTimer) return;
    persistTimer = setTimeout(() => {
      persistTimer = null;
      const tmp = `${stateFile}.tmp`;
      fs.promises
        .writeFile(tmp, JSON.stringify(state, null, 2), { mode: 0o600 })
        .then(() => fs.promises.rename(tmp, stateFile))
        .catch(() => {});
    }, 60);
    persistTimer.unref?.();
  }

  function getFastAuditIntegrity() {
    if (!auditValidCached) return { valid: false, entries: state.auditLedger.length };
    if (verifiedCursor < state.auditLedger.length) {
      const check = verifyAuditChain(state.auditLedger, verifiedCursor);
      auditValidCached = check.valid;
      if (check.valid) verifiedCursor = state.auditLedger.length;
      return check;
    }
    const len = state.auditLedger.length;
    return {
      valid: true,
      entries: len,
      headHash: len > 0 ? state.auditLedger[len - 1].hash : "0".repeat(64),
    };
  }

  function recordAudit(actor, action, target, detail) {
    const entry = appendAuditEntryMut(state.auditLedger, {
      actor: actor || "pixel-10a",
      action,
      target,
      detail,
    });
    schedulePersist();
    broadcastEvent("audit", entry);
    return entry;
  }

  function broadcastEvent(event, data) {
    if (sseClients.size === 0) return;
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of sseClients) {
      try {
        client.res.write(frame);
      } catch {
        sseClients.delete(client);
      }
    }
  }

  const handleRequest = async (req, res) => {
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "Content-Type, X-AgyHQ-Token, Authorization, X-AgyHQ-Device",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      });
      res.end();
      return;
    }

    // Only path + query are needed; never build the base from the client-controlled Host header.
    let urlObj;
    try {
      urlObj = new URL(req.url || "/", "http://localhost");
    } catch {
      sendJson(res, 400, { ok: false, error: "Bad Request" });
      return;
    }
    const pathname = urlObj.pathname;
    const actor = String(req.headers["x-agyhq-device"] || "pixel-10a");
    const clientIp = req.socket?.remoteAddress || "unknown";

    // 1. Public minimal health endpoint
    if (pathname === "/api/hq/health" && req.method === "GET") {
      const ls = resolveLsConfig(runtimeFile);
      sendJson(res, 200, {
        ok: true,
        app: "agyHQ Bridge",
        version: "2.0.0",
        statusLabel: "✨ Fühlen bereit",
        serverTime: new Date().toISOString(),
        authRequired: true,
        lockdownActive: state.lockdown.active,
        lsConfigured: ls.configured,
      });
      return;
    }

    // 2. Authenticated API routes with Brute-Force Shield
    if (pathname.startsWith("/api/hq/")) {
      const rateCheck = rateLimiter.check(clientIp);
      if (!rateCheck.allowed) {
        sendJson(
          res,
          429,
          {
            ok: false,
            error: `Zu viele Fehlversuche — IP temporär gesperrt (${rateCheck.retryAfterSec}s).`,
          },
          { "Retry-After": String(rateCheck.retryAfterSec) }
        );
        return;
      }

      const providedToken = extractToken(req, urlObj);
      if (!verifyAdminToken(providedToken, state.adminToken)) {
        rateLimiter.recordFailure(clientIp);
        sendJson(res, 401, {
          ok: false,
          error: "Unautorisiert — gültiger X-AgyHQ-Token (Admin-Key) erforderlich.",
        });
        return;
      }
      rateLimiter.reset(clientIp);

      const ls = resolveLsConfig(runtimeFile);

      try {
        // SSE Real-time Stream
        if (pathname === "/api/hq/stream" && req.method === "GET") {
          res.writeHead(200, {
            "Content-Type": "text/event-stream; charset=utf-8",
            "Cache-Control": "no-cache, no-transform",
            Connection: "keep-alive",
            "Access-Control-Allow-Origin": "*",
          });
          const clientRecord = {
            id: `sse_${Date.now().toString(36)}`,
            device: actor,
            ip: clientIp,
            connectedAt: new Date().toISOString(),
            res,
          };
          res.write(
            `event: hello\ndata: ${JSON.stringify({
              connectedAt: clientRecord.connectedAt,
              lockdown: state.lockdown,
              lsConfigured: ls.configured,
              pendingApprovals: state.approvals.filter((a) => a.status === "PENDING").length,
            })}\n\n`
          );
          sseClients.add(clientRecord);
          req.on("close", () => sseClients.delete(clientRecord));
          return;
        }

        // Fast O(1) Telemetry Status
        if (pathname === "/api/hq/status" && req.method === "GET") {
          let conversations = [];
          let lsReachable = false;
          let lsError = null;
          if (ls.configured) {
            try {
              const listRes = await callLs(ls, "ListConversations", {
                pageSize: 25,
                includeArchived: false,
              });
              conversations = listRes.conversations || [];
              lsReachable = true;
            } catch (err) {
              lsError = err instanceof Error ? err.message : String(err);
            }
          }

          const feelingCount = conversations.filter(
            (c) => c?.state?.runState === "RUN_STATE_RUNNING"
          ).length;
          const addressPort =
            server.address() && typeof server.address() === "object" ? server.address().port : 4747;

          sendJson(res, 200, {
            ok: true,
            bridgeVersion: "2.0.0",
            serverTime: new Date().toISOString(),
            ls: {
              configured: ls.configured,
              reachable: lsReachable,
              address: ls.lsAddress ? `http://${ls.lsAddress}` : null,
              projectId: ls.projectId || null,
              currentConversationId: ls.currentConversationId || null,
              syncedAt: ls.syncedAt,
              error: lsError,
            },
            summary: {
              totalActiveConversations: conversations.length,
              runningConversations: feelingCount,
              feelingLabel: feelingCount > 0 ? `${feelingCount} am Fühlen ✨` : "Bereit",
              pendingApprovals: state.approvals.filter((a) => a.status === "PENDING").length,
              connectedDevices: sseClients.size,
            },
            lockdown: state.lockdown,
            policies: state.policies,
            scheduledPresets: state.scheduledPresets,
            auditIntegrity: getFastAuditIntegrity(),
            endpoints: listNetworkAddresses(addressPort),
          });
          return;
        }

        // QR Code Pairing Matrix SVG
        if (pathname === "/api/hq/pairing-qr" && req.method === "GET") {
          const addressPort =
            server.address() && typeof server.address() === "object" ? server.address().port : 4747;
          const nets = listNetworkAddresses(addressPort);
          const preferredBase =
            urlObj.searchParams.get("base") ||
            nets.find((n) => n.kind === "lan")?.url ||
            nets[0]?.url ||
            `http://127.0.0.1:${addressPort}`;
          const simNet = nets.find((n) => n.kind === "tailscale");
          const cleanBase = preferredBase.replace(/\/+$/, "");
          const simParam = simNet && simNet.url !== cleanBase ? `&sim=${encodeURIComponent(simNet.url)}` : "";
          const pairingUrl = `${cleanBase}/?pair=${encodeURIComponent(state.adminToken)}&bridge=${encodeURIComponent(cleanBase)}${simParam}`;
          const svg = renderQrSvg(pairingUrl);
          sendJson(res, 200, { ok: true, pairingUrl, fallbackSimUrl: simNet?.url || null, svg, endpoints: nets });
          return;
        }

        // Conversations CRUD + Batch
        if (pathname === "/api/hq/conversations/list" && req.method === "POST") {
          const body = await readJsonBody(req);
          const data = await callLs(ls, "ListConversations", {
            pageSize: Math.min(100, Number(body.pageSize) || 30),
            includeArchived: Boolean(body.includeArchived),
            ...(body.projectId ? { projectId: String(body.projectId) } : {}),
            ...(Array.isArray(body.tags) && body.tags.length ? { tags: body.tags } : {}),
          });
          sendJson(res, 200, { ok: true, ...data });
          return;
        }

        if (pathname === "/api/hq/conversations/get" && req.method === "POST") {
          const body = await readJsonBody(req);
          const data = await callLs(ls, "GetConversation", {
            conversationId: String(body.conversationId || ls.currentConversationId),
          });
          sendJson(res, 200, { ok: true, conversation: data.conversation || data });
          return;
        }

        if (pathname === "/api/hq/conversations/create" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, {
              ok: false,
              error: `READ_ONLY_LOCKDOWN aktiv (${state.lockdown.reason || "Admin-Sperre"}).`,
            });
            return;
          }
          const body = await readJsonBody(req);
          const promptText = String(body.promptText || "").trim();
          const createReq = {
            ...(body.projectId || ls.projectId
              ? { projectId: String(body.projectId || ls.projectId) }
              : {}),
            ...(body.title ? { title: String(body.title) } : {}),
            model: String(body.model || state.policies.defaultModel || "flash"),
            tags: Array.isArray(body.tags) ? body.tags.map(String) : ["agyhq-mobile"],
            ...(promptText ? { prompt: [{ text: promptText }] } : {}),
          };

          const created = await callLs(ls, "CreateConversation", createReq);
          const convId = created?.conversation?.id || "unknown";
          recordAudit(actor, "CREATE_CONVERSATION", convId, {
            title: createReq.title || "(auto)",
            model: createReq.model,
            tags: createReq.tags,
            promptPreview: promptText.slice(0, 120),
          });
          broadcastEvent("conversation_created", { conversation: created.conversation });
          sendJson(res, 200, { ok: true, ...created });
          return;
        }

        if (pathname === "/api/hq/conversations/update" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Änderungen gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const conversationId = String(body.conversationId || "");
          const annotations = body.annotations || {};
          const updated = await callLs(ls, "UpdateConversation", { conversationId, annotations });
          recordAudit(actor, "UPDATE_CONVERSATION", conversationId, { annotations });
          sendJson(res, 200, { ok: true, conversation: updated.conversation || updated });
          return;
        }

        if (pathname === "/api/hq/conversations/batch" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Batch gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const result = await executeBatchConversationAction(callLs, ls, body);
          recordAudit(actor, "BATCH_CONVERSATION_OP", result.operation, {
            processed: result.processed,
            succeeded: result.succeeded.length,
          });
          broadcastEvent("conversations_batch", result);
          sendJson(res, 200, { ok: true, ...result });
          return;
        }

        if (pathname === "/api/hq/conversations/delete" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Löschen gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          if (body.confirmHardDelete !== true) {
            sendJson(res, 400, {
              ok: false,
              error: "Sicherheits-Sperre: confirmHardDelete=true erforderlich (oder nutze Archivieren).",
            });
            return;
          }
          const conversationId = String(body.conversationId || "");
          await callLs(ls, "DeleteConversation", { conversationId });
          recordAudit(actor, "DELETE_CONVERSATION", conversationId, { permanent: true });
          sendJson(res, 200, { ok: true, deletedId: conversationId });
          return;
        }

        // Blueprints / Admin Macros CRUD + Render
        if (pathname === "/api/hq/blueprints" && req.method === "GET") {
          sendJson(res, 200, { ok: true, blueprints: state.blueprints });
          return;
        }

        if (pathname === "/api/hq/blueprints/save" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Blueprint-Änderung gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const bp = {
            id: String(body.id || `bp_${Date.now().toString(36)}`),
            title: String(body.title || "Custom Blueprint"),
            category: String(body.category || "Custom"),
            model: String(body.model || "pro"),
            tags: Array.isArray(body.tags) ? body.tags.map(String) : ["agyhq-blueprint"],
            template: String(body.template || ""),
            defaultVars: body.defaultVars && typeof body.defaultVars === "object" ? body.defaultVars : {},
          };
          const idx = state.blueprints.findIndex((x) => x.id === bp.id);
          if (idx >= 0) state.blueprints[idx] = bp;
          else state.blueprints.unshift(bp);
          recordAudit(actor, "SAVE_BLUEPRINT", bp.id, { title: bp.title });
          sendJson(res, 200, { ok: true, blueprint: bp, blueprints: state.blueprints });
          return;
        }

        if (pathname === "/api/hq/blueprints/delete" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Blueprint-Löschung gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const id = String(body.id || "");
          state.blueprints = state.blueprints.filter((x) => x.id !== id);
          recordAudit(actor, "DELETE_BLUEPRINT", id, {});
          sendJson(res, 200, { ok: true, blueprints: state.blueprints });
          return;
        }

        if (pathname === "/api/hq/blueprints/render" && req.method === "POST") {
          const body = await readJsonBody(req);
          const bp = state.blueprints.find((x) => x.id === body.id);
          if (!bp) {
            sendJson(res, 404, { ok: false, error: "Blueprint nicht gefunden." });
            return;
          }
          const promptText = renderBlueprintPrompt(bp, body.vars || {});
          sendJson(res, 200, { ok: true, blueprint: bp, promptText });
          return;
        }

        // Brain Transcript, Full Artifacts & Search
        if (pathname === "/api/hq/brain/search" && req.method === "GET") {
          const q = urlObj.searchParams.get("q") || "";
          const hits = searchBrainArtifacts(ls.appDataDir, q, 25);
          sendJson(res, 200, { ok: true, query: q, hits });
          return;
        }

        const transcriptMatch = pathname.match(/^\/api\/hq\/brain\/([a-zA-Z0-9_-]+)\/transcript$/);
        if (transcriptMatch && req.method === "GET") {
          const limit = Number(urlObj.searchParams.get("limit")) || 60;
          const result = readBrainTranscript(ls.appDataDir, transcriptMatch[1], limit);
          sendJson(res, 200, { ok: true, conversationId: transcriptMatch[1], ...result });
          return;
        }

        const artifactsMatch = pathname.match(/^\/api\/hq\/brain\/([a-zA-Z0-9_-]+)\/artifacts$/);
        if (artifactsMatch && req.method === "GET") {
          const artifacts = listBrainArtifacts(ls.appDataDir, artifactsMatch[1]);
          sendJson(res, 200, { ok: true, conversationId: artifactsMatch[1], artifacts });
          return;
        }

        const singleArtifactMatch = pathname.match(/^\/api\/hq\/brain\/([^/]+)\/artifact\/([^/]+)$/);
        if (singleArtifactMatch && req.method === "GET") {
          const convId = decodeURIComponent(singleArtifactMatch[1]);
          const artName = decodeURIComponent(singleArtifactMatch[2]);
          const resArt = readBrainArtifactContent(ls.appDataDir, convId, artName);
          if (!resArt.ok) {
            sendJson(res, 400, resArt);
            return;
          }
          sendJson(res, 200, resArt);
          return;
        }

        // Admin Governance, Diagnostics & Security
        if (pathname === "/api/hq/admin/state" && req.method === "GET") {
          sendJson(res, 200, {
            ok: true,
            lockdown: state.lockdown,
            policies: state.policies,
            blueprints: state.blueprints,
            approvals: state.approvals,
            scheduledPresets: state.scheduledPresets,
            auditLedger: state.auditLedger.slice(-50).reverse(),
            auditIntegrity: getFastAuditIntegrity(),
            security: rateLimiter.snapshot(),
          });
          return;
        }

        if (pathname === "/api/hq/admin/diagnostics" && req.method === "GET") {
          const mem = process.memoryUsage();
          sendJson(res, 200, {
            ok: true,
            host: {
              platform: os.platform(),
              arch: os.arch(),
              cpus: os.cpus().length,
              totalMemMb: Math.round(os.totalmem() / 1048576),
              freeMemMb: Math.round(os.freemem() / 1048576),
              uptimeSec: Math.round(os.uptime()),
            },
            bridgeProcess: {
              nodeVersion: process.version,
              rssMb: Math.round(mem.rss / 1048576),
              heapUsedMb: Math.round(mem.heapUsed / 1048576),
              uptimeSec: Math.round(process.uptime()),
              sseDevices: [...sseClients].map((c) => ({
                id: c.id,
                device: c.device,
                ip: c.ip,
                connectedAt: c.connectedAt,
              })),
            },
            rateLimit: rateLimiter.snapshot(),
          });
          return;
        }

        if (pathname === "/api/hq/admin/sessions/revoke" && req.method === "POST") {
          const count = sseClients.size;
          for (const c of sseClients) {
            try {
              c.res.end();
            } catch {
              // ignore
            }
          }
          sseClients.clear();
          const rotatedToken = generateAdminToken();
          state.adminToken = rotatedToken;
          recordAudit(actor, "REVOKE_ALL_DEVICES", "sse+token", { disconnected: count });
          sendJson(res, 200, { ok: true, disconnected: count, rotatedToken });
          return;
        }

        if (pathname === "/api/hq/admin/audit/verify" && req.method === "GET") {
          const full = verifyAuditChain(state.auditLedger, 0);
          auditValidCached = full.valid;
          if (full.valid) verifiedCursor = state.auditLedger.length;
          sendJson(res, 200, { ok: true, ...full });
          return;
        }

        if (pathname === "/api/hq/admin/audit/export" && req.method === "GET") {
          const jsonl = state.auditLedger.map((e) => JSON.stringify(e)).join("\n");
          res.writeHead(200, {
            "Content-Type": "application/x-ndjson; charset=utf-8",
            "Content-Disposition": 'attachment; filename="agyhq-audit-ledger.jsonl"',
            "Access-Control-Allow-Origin": "*",
          });
          res.end(jsonl);
          return;
        }

        if (pathname === "/api/hq/admin/policies" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Policy-Änderung gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const allowedPolicyKeys = [
            "defaultModel",
            "toolExecutionPolicy",
            "sandboxEnabled",
            "internetAccessPolicy",
            "nonWorkspaceFileAccess",
            "cacheHygieneStrict",
            "commandAllowlist",
            "commandDenylist",
            "lockedMcpServers",
          ];
          const patch = {};
          for (const k of allowedPolicyKeys) {
            if (body[k] !== undefined) patch[k] = body[k];
          }
          state.policies = { ...state.policies, ...patch };
          recordAudit(actor, "UPDATE_POLICIES", "global", {
            toolExecutionPolicy: state.policies.toolExecutionPolicy,
            sandboxEnabled: state.policies.sandboxEnabled,
            internetAccessPolicy: state.policies.internetAccessPolicy,
            defaultModel: state.policies.defaultModel,
          });
          sendJson(res, 200, { ok: true, policies: state.policies });
          return;
        }

        if (pathname === "/api/hq/admin/kill-switch" && req.method === "POST") {
          const body = await readJsonBody(req);
          const active = Boolean(body.active);
          state.lockdown = {
            active,
            reason: String(body.reason || (active ? "Google Pixel 10a Emergency Lockdown" : "")),
            updatedAt: new Date().toISOString(),
          };
          let rotatedToken = null;
          if (body.rotateToken === true) {
            rotatedToken = generateAdminToken();
            state.adminToken = rotatedToken;
          }
          recordAudit(actor, active ? "KILL_SWITCH_ENGAGED" : "KILL_SWITCH_RELEASED", "bridge", {
            reason: state.lockdown.reason,
            tokenRotated: Boolean(rotatedToken),
          });
          broadcastEvent("lockdown", state.lockdown);
          sendJson(res, 200, {
            ok: true,
            lockdown: state.lockdown,
            ...(rotatedToken ? { rotatedToken } : {}),
          });
          return;
        }

        if (pathname === "/api/hq/admin/approvals" && req.method === "POST") {
          const body = await readJsonBody(req);
          const check = evaluateCommandSafety(body.command || "", state.policies);
          const item = {
            id: `appr_${Date.now().toString(36)}`,
            createdAt: new Date().toISOString(),
            source: String(body.source || "agent-session"),
            command: String(body.command || ""),
            riskTier: check.tier,
            reason: check.reasons.join("; "),
            status: "PENDING",
          };
          state.approvals = [item, ...state.approvals].slice(0, 100);
          recordAudit(actor, "APPROVAL_QUEUED", item.id, { command: item.command, riskTier: item.riskTier });
          broadcastEvent("approval_queued", item);
          sendJson(res, 200, { ok: true, approval: item });
          return;
        }

        if (pathname === "/api/hq/admin/approvals/decide" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Freigaben während Lockdown gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const id = String(body.id || "");
          const decision = body.decision === "APPROVED" ? "APPROVED" : "REJECTED";
          const target = state.approvals.find((a) => a.id === id);
          if (!target) {
            sendJson(res, 404, { ok: false, error: "Approval-Eintrag nicht gefunden." });
            return;
          }
          target.status = decision;
          target.decidedAt = new Date().toISOString();
          target.decidedBy = actor;
          recordAudit(actor, `APPROVAL_${decision}`, id, { command: target.command });
          broadcastEvent("approval_decided", target);
          sendJson(res, 200, { ok: true, approval: target });
          return;
        }

        if (pathname === "/api/hq/admin/command-check" && req.method === "POST") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...evaluateCommandSafety(body.command || "", state.policies) });
          return;
        }

        if (pathname === "/api/hq/admin/cache-audit" && req.method === "POST") {
          const body = await readJsonBody(req);
          sendJson(res, 200, { ok: true, ...auditPromptCacheHygiene(body) });
          return;
        }

        if (pathname === "/api/hq/oracle/explore" && req.method === "POST") {
          const body = await readJsonBody(req);
          const result = runEmbeddedBfsExploration({
            maxDepth: Math.min(14, Number(body.maxDepth) || 10),
            maxNodes: Math.min(10000, Number(body.maxNodes) || 4000),
          });
          sendJson(res, 200, { ok: true, ...result });
          return;
        }

        if (pathname === "/api/hq/admin/schedules" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — Zeitpläne gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          if (Array.isArray(body.scheduledPresets)) {
            state.scheduledPresets = body.scheduledPresets;
            recordAudit(actor, "UPDATE_SCHEDULES", "cron", { count: state.scheduledPresets.length });
          }
          sendJson(res, 200, { ok: true, scheduledPresets: state.scheduledPresets });
          return;
        }

        if (pathname === "/api/hq/admin/sync-ls" && req.method === "POST") {
          if (state.lockdown.active) {
            sendJson(res, 423, { ok: false, error: "READ_ONLY_LOCKDOWN aktiv — LS-Sync gesperrt." });
            return;
          }
          const body = await readJsonBody(req);
          const candidateAddr = String(body.lsAddress || "").trim();
          if (!/^(localhost|127\.0\.0\.1):\d{2,5}$/.test(candidateAddr)) {
            sendJson(res, 400, { ok: false, error: "Ungültige lsAddress — nur lokales Loopback (localhost/127.0.0.1:PORT) erlaubt." });
            return;
          }
          const synced = {
            lsAddress: candidateAddr,
            csrfToken: String(body.csrfToken || ""),
            projectId: String(body.projectId || ""),
            currentConversationId: String(body.currentConversationId || ""),
            syncedAt: new Date().toISOString(),
          };
          fs.writeFileSync(runtimeFile, JSON.stringify(synced, null, 2), { mode: 0o600 });
          recordAudit(actor, "LS_CREDENTIALS_SYNCED", synced.lsAddress, {});
          sendJson(res, 200, { ok: true, syncedAt: synced.syncedAt });
          return;
        }

        sendJson(res, 404, { ok: false, error: `Unbekannter Endpunkt: ${pathname}` });
      } catch (err) {
        sendJson(res, 500, {
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        });
      }
      return;
    }

    // 3. Static PWA serving from distDir with traversal guard
    if (req.method === "GET" || req.method === "HEAD") {
      const requested = pathname === "/" ? "/index.html" : pathname;
      const resolvedDist = path.resolve(distDir);
      let filePath = path.resolve(resolvedDist, "." + requested);
      if (!filePath.startsWith(resolvedDist)) {
        sendJson(res, 403, { ok: false, error: "Forbidden" });
        return;
      }

      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(resolvedDist, "index.html");
      }

      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
          "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600",
        });
        if (req.method === "HEAD") res.end();
        else fs.createReadStream(filePath).pipe(res);
        return;
      }
    }

    sendJson(res, 404, {
      ok: false,
      error: "dist/ noch nicht gebaut — führe `npm run build` in apps/agyhq aus.",
    });
  };

  // A throwing handler must never become an unhandled rejection (that would kill the bridge).
  const server = http.createServer((req, res) => {
    handleRequest(req, res).catch((err) => {
      console.error("[agyHQ] Request-Handler-Fehler:", err?.message || err);
      try {
        if (!res.headersSent) sendJson(res, 500, { ok: false, error: "Internal Server Error" });
        else res.destroy();
      } catch {
        res.destroy();
      }
    });
  });

  const heartbeatInterval = setInterval(() => {
    if (sseClients.size > 0) {
      broadcastEvent("heartbeat", {
        serverTime: new Date().toISOString(),
        lockdownActive: state.lockdown.active,
        pendingApprovals: state.approvals.filter((a) => a.status === "PENDING").length,
      });
    }
  }, 3000);
  heartbeatInterval.unref();

  return { server, state, rateLimiter };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.AGYHQ_PORT) || 4747;
  const host = process.env.AGYHQ_HOST || "0.0.0.0";
  const { server, state } = createAgyHqServer();
  server.listen(port, host, () => {
    const nets = listNetworkAddresses(port);
    const ls = resolveLsConfig(RUNTIME_FILE);
    const primaryNet = nets.find((n) => n.kind === "lan") || nets[0];
    const simNet = nets.find((n) => n.kind === "tailscale");
    const primaryBase = primaryNet ? primaryNet.url : `http://127.0.0.1:${port}`;
    const simQuery = simNet && simNet.url !== primaryBase ? `&sim=${encodeURIComponent(simNet.url)}` : "";
    const pairLink = `${primaryBase}/?pair=${encodeURIComponent(state.adminToken)}&bridge=${encodeURIComponent(primaryBase)}${simQuery}`;
    console.log("\n╔══════════════════════════════════════════════════════════════════╗");
    console.log("║  ⚡ agyHQ BRIDGE v2.0 — GOOGLE PIXEL 10a OBSIDIAN ADMIN SERVER   ║");
    console.log("╚══════════════════════════════════════════════════════════════════╝");
    console.log(`  Lokal:       http://127.0.0.1:${port}`);
    for (const n of nets) {
      const label = n.kind === "tailscale" ? "Dual-SIM/TS" : "Heim-WLAN  ";
      console.log(`  ${label}: ${n.url}/?pair=${encodeURIComponent(state.adminToken)}&bridge=${encodeURIComponent(n.url)}`);
    }
    console.log(`  APK-DeepLink: agyhq://pair?bridge=${encodeURIComponent(primaryBase)}&token=${encodeURIComponent(state.adminToken)}`);
    console.log(`  Admin-Token:  ${state.adminToken}`);
    console.log(
      `  LS-Status:    ${ls.configured ? `✨ FÜHLEN BEREIT (${ls.lsAddress})` : "DEMO/QUEUE — führe 'npm run sync:ls' aus"}`
    );
    console.log("\n  📷 Direkt mit Google Pixel 10a Kamera scannen:\n");
    try {
      console.log(renderQrTerminal(pairLink));
    } catch {
      // ignore if URL exceeds QR v6
    }
    console.log("────────────────────────────────────────────────────────────────────\n");
  });
}
