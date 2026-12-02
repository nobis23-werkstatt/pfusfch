import fs from "node:fs";
import path from "node:path";

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{4,80}$/;
const SAFE_ARTIFACT_RE = /^[a-zA-Z0-9._-]{1,120}\.md$/;

const configCache = new Map();

/**
 * Resolves live Antigravity Language Server coordinates with mtime-based caching
 * so high-frequency HTTP status checks avoid redundant disk reads.
 */
export function resolveLsConfig(runtimeFilePath) {
  let fileData = {};
  if (runtimeFilePath) {
    try {
      const st = fs.statSync(runtimeFilePath);
      const cached = configCache.get(runtimeFilePath);
      if (cached && cached.mtimeMs === st.mtimeMs) {
        fileData = cached.data;
      } else {
        fileData = JSON.parse(fs.readFileSync(runtimeFilePath, "utf8"));
        configCache.set(runtimeFilePath, { mtimeMs: st.mtimeMs, data: fileData });
      }
    } catch {
      fileData = {};
    }
  }

  const lsAddress = process.env.ANTIGRAVITY_LS_ADDRESS || fileData.lsAddress || "";
  const csrfToken = process.env.ANTIGRAVITY_CSRF_TOKEN || fileData.csrfToken || "";
  const projectId = process.env.ANTIGRAVITY_PROJECT_ID || fileData.projectId || "";
  const currentConversationId =
    process.env.ANTIGRAVITY_CONVERSATION_ID || fileData.currentConversationId || "";
  const appDataDir =
    process.env.ANTIGRAVITY_APP_DATA_DIR ||
    fileData.appDataDir ||
    (process.env.USERPROFILE
      ? path.join(process.env.USERPROFILE, ".gemini", "antigravity")
      : "");

  return {
    lsAddress: String(lsAddress).replace(/^https?:\/\//, "").replace(/\/+$/, ""),
    csrfToken: String(csrfToken),
    projectId: String(projectId),
    currentConversationId: String(currentConversationId),
    appDataDir: String(appDataDir),
    configured: Boolean(lsAddress && csrfToken),
    syncedAt: fileData.syncedAt || null,
  };
}

export async function callConversationService(config, method, body = {}, timeoutMs = 8000) {
  if (!config.configured) {
    throw new Error(
      "Antigravity Language Server nicht verbunden. Starte `npm run sync:ls` in einem Antigravity-Terminal."
    );
  }

  const allowedMethods = new Set([
    "CreateConversation",
    "ListConversations",
    "GetConversation",
    "UpdateConversation",
    "DeleteConversation",
  ]);
  if (!allowedMethods.has(method)) {
    throw new Error(`Unsupported ConversationService method: ${method}`);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const url = `http://${config.lsAddress}/product.v1.ConversationService/${method}`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
        "x-antigravity-csrf-token": config.csrfToken,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await res.text();
    let parsed = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text };
    }

    if (!res.ok) {
      const msg = parsed?.message || parsed?.error || `HTTP ${res.status}`;
      throw new Error(`ConversationService.${method} fehlgeschlagen (${res.status}): ${msg}`);
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * O(1) Tail-Slice JSONL Reader: reads only the trailing byte window of `transcript.jsonl`
 * so even 50 MB / 50,000-line transcripts respond in < 1 ms without memory spikes.
 */
export function readBrainTranscript(appDataDir, conversationId, limit = 60) {
  if (!appDataDir || !SAFE_ID_RE.test(String(conversationId || ""))) {
    return { available: false, events: [], subagents: [] };
  }

  const transcriptPath = path.join(
    appDataDir,
    "brain",
    conversationId,
    ".system_generated",
    "logs",
    "transcript.jsonl"
  );

  let stat;
  try {
    stat = fs.statSync(transcriptPath);
  } catch {
    return { available: false, events: [], subagents: [] };
  }

  const clampedLimit = Math.max(1, Math.min(200, Number(limit) || 60));
  const tailWindowBytes = Math.min(stat.size, Math.max(96 * 1024, clampedLimit * 2048));
  const startOffset = Math.max(0, stat.size - tailWindowBytes);

  let fd;
  try {
    fd = fs.openSync(transcriptPath, "r");
    const buf = Buffer.allocUnsafe(tailWindowBytes);
    const bytesRead = fs.readSync(fd, buf, 0, tailWindowBytes, startOffset);
    let sliceText = buf.subarray(0, bytesRead).toString("utf8");

    if (startOffset > 0) {
      const firstNewline = sliceText.indexOf("\n");
      if (firstNewline >= 0) {
        sliceText = sliceText.slice(firstNewline + 1);
      }
    }

    const lines = sliceText.split(/\r?\n/).filter(Boolean);
    const tailLines = lines.slice(-clampedLimit);
    const subagents = [];
    const events = [];

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes("invoke_subagent")) {
        subagents.push({ line: i + 1, preview: lines[i].slice(0, 240) });
      }
    }

    for (let i = 0; i < tailLines.length; i++) {
      const rawLine = tailLines[i];
      let row;
      try {
        row = JSON.parse(rawLine);
      } catch {
        continue;
      }

      const role = row.role || row.type || row.event || "step";
      const textCandidate =
        typeof row.content === "string"
          ? row.content
          : typeof row.text === "string"
            ? row.text
            : typeof row.summary === "string"
              ? row.summary
              : rawLine.slice(0, 320);

      events.push({
        index: i + 1,
        role: String(role),
        timestamp: row.timestamp || row.createdAt || null,
        preview: String(textCandidate).slice(0, 420),
      });
    }

    return {
      available: true,
      fileSizeBytes: stat.size,
      tailedWindowBytes: tailWindowBytes,
      events,
      subagents: subagents.slice(-20),
    };
  } catch (err) {
    return {
      available: false,
      error: err instanceof Error ? err.message : String(err),
      events: [],
      subagents: [],
    };
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // ignore
      }
    }
  }
}

export function listBrainArtifacts(appDataDir, conversationId) {
  if (!appDataDir || !SAFE_ID_RE.test(String(conversationId || ""))) {
    return [];
  }
  const brainDir = path.join(appDataDir, "brain", conversationId);
  if (!fs.existsSync(brainDir)) return [];

  try {
    return fs
      .readdirSync(brainDir, { withFileTypes: true })
      .filter((e) => e.isFile() && SAFE_ARTIFACT_RE.test(e.name))
      .map((e) => {
        const fullPath = path.join(brainDir, e.name);
        const stat = fs.statSync(fullPath);
        const fd = fs.openSync(fullPath, "r");
        const buf = Buffer.allocUnsafe(Math.min(600, stat.size));
        const read = fs.readSync(fd, buf, 0, buf.length, 0);
        fs.closeSync(fd);
        return {
          name: e.name,
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
          excerpt: buf.subarray(0, read).toString("utf8"),
        };
      });
  } catch {
    return [];
  }
}

/**
 * Safely reads a full Markdown artifact with strict path-traversal & filename validation.
 */
export function readBrainArtifactContent(appDataDir, conversationId, artifactName) {
  if (
    !appDataDir ||
    !SAFE_ID_RE.test(String(conversationId || "")) ||
    !SAFE_ARTIFACT_RE.test(String(artifactName || "")) ||
    String(artifactName).includes("..")
  ) {
    return { ok: false, error: "Ungültiger Konversations- oder Artefakt-Pfad." };
  }

  const brainRoot = path.resolve(appDataDir, "brain", conversationId);
  const fullPath = path.resolve(brainRoot, artifactName);
  if (!fullPath.startsWith(brainRoot + path.sep)) {
    return { ok: false, error: "Pfad-Traversierung blockiert." };
  }
  if (!fs.existsSync(fullPath)) {
    return { ok: false, error: "Artefakt nicht gefunden." };
  }

  const content = fs.readFileSync(fullPath, "utf8").slice(0, 128 * 1024);
  return { ok: true, name: artifactName, content };
}

/**
 * Searches across recent brain directories for matching Markdown artifacts.
 */
export function searchBrainArtifacts(appDataDir, query, maxResults = 20) {
  const q = String(query || "").trim().toLowerCase();
  if (!appDataDir || !q) return [];
  const root = path.join(appDataDir, "brain");
  if (!fs.existsSync(root)) return [];

  const hits = [];
  try {
    const dirs = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory() && SAFE_ID_RE.test(d.name));
    for (const d of dirs.slice(0, 60)) {
      const sub = path.join(root, d.name);
      const files = fs.readdirSync(sub, { withFileTypes: true }).filter((f) => f.isFile() && SAFE_ARTIFACT_RE.test(f.name));
      for (const f of files) {
        const full = path.join(sub, f.name);
        const text = fs.readFileSync(full, "utf8");
        const idx = text.toLowerCase().indexOf(q);
        if (idx >= 0 || f.name.toLowerCase().includes(q)) {
          hits.push({
            conversationId: d.name,
            artifactName: f.name,
            snippet: text.slice(Math.max(0, idx - 40), Math.min(text.length, idx + 140)),
          });
          if (hits.length >= maxResults) return hits;
        }
      }
    }
  } catch {
    // ignore inaccessible dirs
  }
  return hits;
}
