import {
  SKILL_LAUNCHERS,
  bridgeFetch,
  checkCommandLocal,
  escapeHtml,
  extractPairingFromText,
  sanitizePairing,
  interpolateBlueprint,
  lintPromptCacheLocal,
  loadClientState,
  openBridgeSse,
  saveClientState,
  syncNativeDaemon,
  triggerHaptic,
  trimLocalCaches,
  validateBridgeUrlSecurity,
} from "./hqClient.mjs";
import { renderCommandView } from "./views/commandView.mjs";
import { renderSessionsView } from "./views/sessionsView.mjs";
import { renderAdminView } from "./views/adminView.mjs";
import { renderFleetView, renderPixelView } from "./views/fleetPixelView.mjs";

const clientInit = loadClientState();

const state = {
  client: clientInit,
  activeTab: "command",
  bridgeOnline: false,
  lsReachable: false,
  sseConnected: false,
  latencyMs: null,
  endpoints: [],
  toast: null,
  toastTimer: null,
  quickDrawerOpen: false,

  // Command composer
  missionTitle: "",
  missionPrompt: "",
  missionModel: clientInit.demoPolicies.defaultModel || "pro",
  missionTags: "agyhq-pixel, pixel-10a",
  blueprintTarget: "apps/agyhq",
  blueprints: [...clientInit.demoBlueprints],
  dictating: false,

  // Sessions & Brain
  conversations: [...clientInit.demoConversations],
  sessionFilter: "all",
  selectedConvId: null,
  selectedBatchIds: [],
  transcriptEvents: [],
  artifacts: [],
  openArtifactModal: null,
  brainSearchQuery: "",
  brainSearchHits: [],
  confirmDeleteId: null,

  // Admin & Diagnostics
  lockdown: { ...clientInit.demoLockdown },
  policies: { ...clientInit.demoPolicies },
  approvals: [...clientInit.demoApprovals],
  scheduledPresets: [],
  auditLedger: [...clientInit.demoAuditLedger],
  auditValid: true,
  diagnostics: null,
  oracleReport: null,
  killArmed: false,
  cmdProbeInput: "git status",
  cacheProbeSys: "Du bist Antigravity. Statischer System-Vorspann ohne Uhrzeit.",
  cacheProbeMsg: "MODUS: AUTONOM",

  // Pixel 10a Pairing & Dual-SIM inputs
  bridgeUrlInput: clientInit.bridgeUrl,
  fallbackSimUrlInput: clientInit.fallbackSimUrl || "",
  adminTokenInput: clientInit.adminToken,
  deviceLabelInput: clientInit.deviceLabel,
  pairingQrSvg: "",
  pairingUrl: "",
};

let activeSse = null;
let activeSseRoute = null;
let pollTimerId = null;

function restartPollTimer() {
  if (pollTimerId) clearInterval(pollTimerId);
  const intervalMs = state.client.pixel.dualSimDataSaver ? 28_000 : 12_000;
  pollTimerId = setInterval(() => void refreshFromBridge(true), intervalMs);
}

function showToast(msg, haptic = "tap") {
  triggerHaptic(haptic, state.client.pixel.haptics);
  state.toast = msg;
  if (state.toastTimer) clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => {
    state.toast = null;
    render({ preserveFocus: true });
  }, 3000);
  render({ preserveFocus: true });
}

function applyPixelBodyClasses() {
  const b = document.body;
  const p = state.client.pixel;
  b.classList.toggle("privacy-shield", Boolean(p.privacyShield));
  b.classList.toggle("punch-hole-safe", Boolean(p.punchHoleSafe));
  b.classList.toggle("obsidian-oled", Boolean(p.obsidianOled));
  b.classList.toggle("night-ops", Boolean(p.nightOps));
  b.classList.toggle("one-hand-right", p.oneHandMode === "right");
  b.classList.toggle("one-hand-left", p.oneHandMode === "left");
}

function connectLiveSse() {
  if (activeSse) {
    activeSse.close();
    activeSse = null;
  }
  state.sseConnected = false;
  activeSseRoute = state.client.activeRoute;
  activeSse = openBridgeSse(state.client, (evtName, payload) => {
    state.sseConnected = true;
    if (evtName === "lockdown") {
      state.lockdown = payload;
      render({ preserveFocus: true });
    } else if (evtName === "approval_queued") {
      state.approvals = [payload, ...state.approvals];
      showToast(`🛂 Neue Freigabe-Anfrage: ${payload.command}`, "warn");
    } else if (evtName === "approval_decided" || evtName === "conversation_created" || evtName === "conversations_batch") {
      void refreshFromBridge(true);
    }
  });
}

async function refreshFromBridge(silent = true) {
  try {
    const { data, latencyMs } = await bridgeFetch(state.client, "/api/hq/status");
    state.bridgeOnline = true;
    state.latencyMs = latencyMs;
    state.lsReachable = Boolean(data.ls?.reachable);
    state.lockdown = data.lockdown || { active: false, reason: "" };
    state.policies = data.policies || state.policies;
    state.scheduledPresets = data.scheduledPresets || [];
    state.endpoints = data.endpoints || [];
    state.auditValid = data.auditIntegrity?.valid !== false;

    const adminRes = await bridgeFetch(state.client, "/api/hq/admin/state");
    state.approvals = adminRes.data.approvals || [];
    state.auditLedger = adminRes.data.auditLedger || [];
    if (Array.isArray(adminRes.data.blueprints) && adminRes.data.blueprints.length) {
      state.blueprints = adminRes.data.blueprints;
    }

    if (state.lsReachable) {
      const pageSize = state.client.pixel.dualSimDataSaver ? 15 : 40;
      const convRes = await bridgeFetch(state.client, "/api/hq/conversations/list", {
        method: "POST",
        body: { pageSize, includeArchived: state.sessionFilter === "archived" },
      });
      state.conversations = convRes.data.conversations || [];
    }

    if (state.client.outboxQueue.length > 0 && !state.lockdown.active && state.lsReachable) {
      let sent = 0;
      const keep = [];
      for (const item of state.client.outboxQueue) {
        try {
          await bridgeFetch(state.client, "/api/hq/conversations/create", { method: "POST", body: item });
          sent++;
        } catch {
          keep.push(item);
        }
      }
      state.client.outboxQueue = keep;
      saveClientState(state.client);
      if (sent > 0) showToast(`📡 ${sent} gepufferte Mission(en) gesendet!`, "success");
    }

    const feelingCount = state.conversations.filter((c) => c?.state?.runState === "RUN_STATE_RUNNING").length;
    const routeTag = state.client.activeRoute === "sim-fallback" ? "SIM-Tunnel" : "WLAN";
    syncNativeDaemon(
      state.client.pixel.lockscreenDaemon,
      `${feelingCount > 0 ? `${feelingCount} am Fühlen ✨` : "Ruhemodus"} · ${routeTag} ${latencyMs}ms`
    );

    if (!activeSse || activeSseRoute !== state.client.activeRoute) connectLiveSse();
    if (!silent) showToast(`✅ Verbunden über ${routeTag} (${latencyMs} ms)`, "success");
    render({ preserveFocus: true });
  } catch (err) {
    state.bridgeOnline = false;
    state.lsReachable = false;
    state.sseConnected = false;
    syncNativeDaemon(state.client.pixel.lockscreenDaemon, `Offline-Queue (${state.client.outboxQueue.length}) · Bereit`);
    if (!silent) showToast(`⚠️ Offline/Demo: ${err instanceof Error ? err.message : String(err)}`, "warn");
    render({ preserveFocus: true });
  }
}

async function dispatchMission() {
  const promptText = state.missionPrompt.trim();
  if (!promptText) return showToast("Bitte Befehl oder Blueprint wählen.", "warn");
  if (state.lockdown.active) return showToast("⛔ LOCKDOWN aktiv — entsperre zuerst den Kill-Switch!", "kill");

  const tags = state.missionTags.split(",").map((t) => t.trim()).filter(Boolean);
  const payload = {
    title: state.missionTitle.trim() || undefined,
    model: state.missionModel,
    tags: tags.length ? tags : ["agyhq-pixel"],
    promptText,
  };

  if (state.bridgeOnline && state.lsReachable) {
    try {
      const { data } = await bridgeFetch(state.client, "/api/hq/conversations/create", { method: "POST", body: payload });
      state.missionPrompt = "";
      state.missionTitle = "";
      showToast(`🚀 Mission im Fühlen (${data.conversation?.id?.slice(0, 10) || state.missionModel})`, "success");
      state.activeTab = "sessions";
      await refreshFromBridge(true);
      return;
    } catch (err) {
      return showToast(`Fehler: ${err.message}`, "warn");
    }
  }

  const localConv = {
    id: `conv_queued_${Date.now().toString(36)}`,
    metadata: { createTime: new Date().toISOString(), tags: payload.tags },
    annotations: { title: payload.title || promptText.slice(0, 44), pinned: true, starred: false, archived: false, tags: payload.tags },
    state: { summary: `[Outbox] ${promptText.slice(0, 90)}`, runState: "RUN_STATE_RUNNING", updateTime: new Date().toISOString() },
  };
  state.client.outboxQueue.push({ ...payload, queuedAt: new Date().toISOString() });
  state.client.demoConversations = [localConv, ...state.client.demoConversations];
  state.conversations = [...state.client.demoConversations];
  saveClientState(state.client);
  state.missionPrompt = "";
  state.missionTitle = "";
  state.activeTab = "sessions";
  showToast("📥 In Offline-Outbox gepuffert", "success");
}

function updateLiveAuditorsInPlace() {
  const cmdOut = document.getElementById("cmd-audit-out");
  if (cmdOut) {
    const cmdAudit = checkCommandLocal(state.cmdProbeInput, state.policies);
    cmdOut.innerHTML = `
      <span class="badge ${cmdAudit.tier === "BLOCKED" ? "err" : cmdAudit.tier === "SAFE_READ" ? "running" : "warn"}">${escapeHtml(cmdAudit.tier)}</span>
      <span style="font-size:11px; color:var(--text-muted); font-family:var(--font-mono);">${escapeHtml(cmdAudit.reason)}</span>
    `;
  }
  const cacheOut = document.getElementById("cache-audit-out");
  if (cacheOut) {
    const findings = lintPromptCacheLocal(state.cacheProbeSys, state.cacheProbeMsg);
    cacheOut.innerHTML = findings
      .map(
        (f) => `<div style="font-family:var(--font-mono); font-size:11px; color:${f.level === "ERROR" ? "#ff6b81" : "var(--emerald)"};">[${f.level}] ${escapeHtml(f.msg)}</div>`
      )
      .join("");
  }
}

function renderStatusPillHtml() {
  if (state.lockdown.active) {
    return `<span class="pill lockdown" data-click="goto-admin" style="cursor:pointer;"><span class="dot"></span>LOCKDOWN</span>`;
  }
  const anyFeeling = state.conversations.some((c) => c?.state?.runState === "RUN_STATE_RUNNING");
  return `<span class="pill ${state.bridgeOnline ? "live" : "demo"}" id="pill-ping" data-click="refresh-bridge" style="cursor:pointer;">
    <span class="dot"></span>
    ${
      anyFeeling
        ? `FÜHLEN ✨${state.latencyMs ? ` · ${state.latencyMs}ms` : ""}`
        : state.bridgeOnline
          ? state.lsReachable
            ? `LIVE ${state.latencyMs}ms`
            : "BRIDGE AN"
          : "OFFLINE/DEMO"
    }
  </span>`;
}

function renderBannerHtml() {
  return state.lockdown.active
    ? `<div class="lockdown-banner">
         <span>⛔ READ_ONLY_LOCKDOWN AKTIV — Neue Läufe blockiert</span>
         <button type="button" class="btn-ghost" data-click="goto-admin">Entsperren</button>
       </div>`
    : "";
}

export function render({ preserveFocus = false } = {}) {
  applyPixelBodyClasses();
  const root = document.getElementById("root");
  if (!root) return;

  const activeEl = document.activeElement;
  if (
    preserveFocus &&
    activeEl &&
    (activeEl.tagName === "INPUT" || activeEl.tagName === "TEXTAREA" || activeEl.tagName === "SELECT") &&
    root.contains(activeEl)
  ) {
    // Update live status pill, emergency lockdown banner & toast in-place WITHOUT disturbing typing focus!
    const statusSlot = document.getElementById("live-status-slot");
    if (statusSlot) statusSlot.innerHTML = renderStatusPillHtml();
    const bannerSlot = document.getElementById("live-banner-slot");
    if (bannerSlot) bannerSlot.innerHTML = renderBannerHtml();
    const toastSlot = document.getElementById("live-toast-slot");
    if (toastSlot) toastSlot.innerHTML = state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : "";
    return;
  }

  const prevScroll = root.querySelector(".viewport")?.scrollTop || 0;
  const prevLogScrolls = [...root.querySelectorAll(".log-stream")].map((el) => el.scrollTop);
  const pendingApprovals = state.approvals.filter((a) => a.status === "PENDING").length;
  const routeBadge = state.client.activeRoute === "sim-fallback" ? "SIM" : "PIXEL 10a";

  root.innerHTML = `
    <div class="app-shell">
      <div class="pixel-accent-bar"></div>
      <header class="hud-header">
        <div class="header-row">
          <div class="brand-cluster">
            <div class="brand-ring">HQ</div>
            <div>
              <div class="brand-title">
                <span>agyHQ</span>
                <span style="font-size:10px; font-family:var(--font-mono); color:var(--accent);">${routeBadge}</span>
              </div>
              <div class="brand-sub">Obsidian · 128 GB · Privacy</div>
            </div>
          </div>
          <div class="status-pills" id="live-status-slot">
            ${renderStatusPillHtml()}
          </div>
        </div>
      </header>

      <div id="live-banner-slot">${renderBannerHtml()}</div>

      <main class="viewport">
        ${state.activeTab === "command" ? renderCommandView(state) : ""}
        ${state.activeTab === "sessions" ? renderSessionsView(state) : ""}
        ${state.activeTab === "admin" ? renderAdminView(state) : ""}
        ${state.activeTab === "fleet" ? renderFleetView(state) : ""}
        ${state.activeTab === "pixel" ? renderPixelView(state) : ""}
      </main>

      ${
        state.client.pixel.quickPill
          ? `<div style="position:fixed; right:14px; bottom:76px; z-index:45; display:flex; flex-direction:column; align-items:flex-end; gap:6px;">
               ${
                 state.quickDrawerOpen
                   ? `<div class="card accent-card" style="padding:8px; gap:6px; box-shadow:0 10px 30px rgba(0,0,0,0.85);">
                        <button type="button" class="btn-ghost" data-click="quick-voice">🎙️ Pixel-Diktat</button>
                        <button type="button" class="btn-danger" data-click="kill-toggle">🛑 ${state.lockdown.active ? "Unlock" : "Lockdown"}</button>
                      </div>`
                   : ""
               }
               <button type="button" class="btn-primary" style="width:44px; height:44px; border-radius:999px; padding:0; box-shadow:0 6px 20px rgba(0,0,0,0.7);" data-click="toggle-quick-drawer" title="Pixel Daumen-Schnellmenü">
                 ⚡
               </button>
             </div>`
          : ""
      }

      <div id="live-toast-slot">${state.toast ? `<div class="toast">${escapeHtml(state.toast)}</div>` : ""}</div>

      <nav class="bottom-nav">
        ${[
          ["command", "⚡", "Steuern"],
          ["sessions", "📡", "Sessions"],
          ["admin", "🛡️", pendingApprovals > 0 ? `Admin(${pendingApprovals})` : "Admin"],
          ["fleet", "🔌", "Fleet"],
          ["pixel", "📱", "Pixel 10a"],
        ]
          .map(
            ([id, icon, label]) => `
            <button type="button" class="nav-btn ${state.activeTab === id ? "active" : ""}" data-tab="${id}">
              <span class="nav-icon">${icon}</span>
              <span>${escapeHtml(label)}</span>
            </button>`
          )
          .join("")}
      </nav>
    </div>
  `;

  const vp = root.querySelector(".viewport");
  if (vp && prevScroll > 0) vp.scrollTop = prevScroll;
  const nextLogs = root.querySelectorAll(".log-stream");
  prevLogScrolls.forEach((sc, idx) => {
    if (sc > 0 && nextLogs[idx]) nextLogs[idx].scrollTop = sc;
  });
}

function attachDelegatedListeners(root) {
  root.addEventListener("input", (ev) => {
    const t = ev.target;
    const bindKey = t.getAttribute("data-bind");
    if (bindKey) {
      state[bindKey] = t.value;
      return;
    }
    const liveKey = t.getAttribute("data-bind-live");
    if (liveKey) {
      state[liveKey] = t.value;
      updateLiveAuditorsInPlace();
    }
  });

  root.addEventListener("change", async (ev) => {
    const t = ev.target;
    if (t.getAttribute("data-action") === "change-model") {
      state.missionModel = t.value;
      triggerHaptic("tap", state.client.pixel.haptics);
      render();
      return;
    }
    if (t.getAttribute("data-action") === "one-hand") {
      state.client.pixel.oneHandMode = t.value;
      saveClientState(state.client);
      showToast("📱 Einhand-Daumenzone angepasst", "tap");
      return;
    }
    const policyField = t.getAttribute("data-policy-select");
    if (policyField) {
      const patch = { [policyField]: t.value };
      state.policies = { ...state.policies, ...patch };
      state.client.demoPolicies = state.policies;
      saveClientState(state.client);
      if (state.bridgeOnline) {
        await bridgeFetch(state.client, "/api/hq/admin/policies", { method: "POST", body: patch }).catch(() => {});
      }
      showToast("🛡️ Policy gespeichert", "tap");
    }
  });

  root.addEventListener("click", async (ev) => {
    const btn = ev.target.closest("button, [data-click], [data-open-artifact]");
    if (!btn) return;

    const tab = btn.getAttribute("data-tab");
    if (tab) {
      state.activeTab = tab;
      state.killArmed = false;
      state.quickDrawerOpen = false;
      triggerHaptic("tap", state.client.pixel.haptics);
      render();
      return;
    }

    const action = btn.getAttribute("data-click");
    if (action === "refresh-bridge") return void refreshFromBridge(false);
    if (action === "goto-admin") {
      state.activeTab = "admin";
      return render();
    }
    if (action === "toggle-quick-drawer") {
      state.quickDrawerOpen = !state.quickDrawerOpen;
      triggerHaptic("tap", state.client.pixel.haptics);
      return render();
    }
    if (action === "quick-voice") {
      state.quickDrawerOpen = false;
      state.activeTab = "command";
      render();
    }
    if (action === "voice-dictate" || action === "quick-voice") {
      if (window.AgyHqNativeBridge) {
        if (window.AgyHqNativeBridge.startVoiceInput && window.AgyHqNativeBridge.startVoiceInput()) {
          return showToast("🎙️ System-Spracherkennung gestartet...", "tap");
        }
        return showToast("⚠️ Keine Android-Spracherkennung gefunden — bitte Gboard-Mikrofon nutzen oder tippen.", "warn");
      }
      return showToast("🎙️ Nutze das System-Tastaturmikrofon zum Diktieren.", "tap");
    }
    if (action === "copy-prompt") {
      const txt = state.missionPrompt.trim();
      if (!txt) return showToast("Prompt-Feld ist leer.", "warn");
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(txt).catch(() => {});
      }
      return showToast("📋 Cache-sicherer Prompt kopiert!", "success");
    }
    if (action === "dispatch-mission") return void dispatchMission();
    if (action === "save-blueprint") {
      if (!state.missionPrompt.trim()) return showToast("Prompt-Feld ist leer.", "warn");
      const bp = {
        id: `bp_${Date.now().toString(36)}`,
        title: `⚡ ${state.missionTitle.trim() || state.missionPrompt.slice(0, 24)}`,
        category: "Custom",
        model: state.missionModel,
        tags: ["agyhq-macro"],
        template: state.missionPrompt,
        defaultVars: { target: state.blueprintTarget },
      };
      state.blueprints = [bp, ...state.blueprints];
      state.client.demoBlueprints = state.blueprints;
      saveClientState(state.client);
      if (state.bridgeOnline) {
        await bridgeFetch(state.client, "/api/hq/blueprints/save", { method: "POST", body: bp }).catch(() => {});
      }
      return showToast("💾 Als Makro-Blueprint gespeichert!", "success");
    }

    if (action === "batch-archive-idle") {
      const idleIds = state.conversations
        .filter((c) => c.state?.runState !== "RUN_STATE_RUNNING" && !c.annotations?.pinned && !c.annotations?.archived)
        .map((c) => c.id);
      if (!idleIds.length) return showToast("Keine ungepinnten Idle-Sessions vorhanden.", "tap");
      if (state.bridgeOnline && state.lsReachable) {
        await bridgeFetch(state.client, "/api/hq/conversations/batch", {
          method: "POST",
          body: { conversationIds: idleIds, operation: "archive" },
        });
        await refreshFromBridge(true);
      } else {
        state.conversations.forEach((c) => {
          if (idleIds.includes(c.id)) c.annotations = { ...(c.annotations || {}), archived: true };
        });
      }
      return showToast(`🧹 ${idleIds.length} Idle-Sessions archiviert`, "success");
    }

    if (action === "clear-batch") {
      state.selectedBatchIds = [];
      return render();
    }

    if (action === "search-brain") {
      if (!state.brainSearchQuery.trim()) {
        state.brainSearchHits = [];
        return render();
      }
      if (state.bridgeOnline) {
        const res = await bridgeFetch(state.client, `/api/hq/brain/search?q=${encodeURIComponent(state.brainSearchQuery)}`).catch(() => null);
        state.brainSearchHits = res?.data?.hits || [];
      }
      return render();
    }

    if (action === "close-artifact") {
      state.openArtifactModal = null;
      return render();
    }

    if (action === "kill-toggle") {
      if (!state.lockdown.active && !state.killArmed) {
        state.killArmed = true;
        return showToast("⚠️ KILL-SWITCH SCHARF — nochmals tippen!", "warn");
      }
      state.killArmed = false;
      const next = !state.lockdown.active;
      if (state.bridgeOnline) {
        const res = await bridgeFetch(state.client, "/api/hq/admin/kill-switch", {
          method: "POST",
          body: { active: next, reason: next ? "Google Pixel 10a Admin-Stopp" : "" },
        }).catch(() => null);
        if (res) state.lockdown = res.data.lockdown;
      } else {
        state.lockdown = { active: next, reason: "Lokal", updatedAt: new Date().toISOString() };
      }
      return showToast(next ? "🛑 LOCKDOWN AKTIV" : "✅ Lockdown aufgehoben", next ? "kill" : "success");
    }

    if (action === "revoke-sessions") {
      if (!state.bridgeOnline) return showToast("Nur bei aktiver Bridge verfügbar.", "warn");
      const { data } = await bridgeFetch(state.client, "/api/hq/admin/sessions/revoke", { method: "POST", body: {} });
      state.client.adminToken = data.rotatedToken;
      state.adminTokenInput = data.rotatedToken;
      saveClientState(state.client);
      connectLiveSse();
      return showToast(`🔑 Neuer Admin-Token aktiv (${data.disconnected} SSE getrennt)`, "success");
    }

    if (action === "load-diagnostics") {
      if (!state.bridgeOnline) return showToast("Verbinde zuerst die PC-Bridge.", "warn");
      const { data } = await bridgeFetch(state.client, "/api/hq/admin/diagnostics");
      state.diagnostics = data;
      return render();
    }

    if (action === "run-oracle-bfs") {
      if (state.bridgeOnline) {
        const { data } = await bridgeFetch(state.client, "/api/hq/oracle/explore", {
          method: "POST",
          body: { maxDepth: 10, maxNodes: 4000 },
        });
        state.oracleReport = data;
      } else {
        state.oracleReport = {
          shortestPath: [
            "scan_terminal_qr_full",
            "verify_cache_hygiene",
            "dispatch_mission",
            "switch_to_sim_mobile",
            "queue_chained_deploy_cmd",
            "approve_pending_deploy",
            "verify_sovereign_goal",
          ],
          elapsedMs: 1.4,
          statesExplored: 256,
          traps: [
            { action: "probe_without_token", reason: "HTTP 429 Rate-Limit Sperre", hits: 12 },
            { action: "switch_to_sim_mobile", reason: "WLAN verloren ohne Dual-SIM Fallback-URL", hits: 8 },
          ],
        };
      }
      showToast("🔮 Orakel-Zustandsraum durchsucht!", "success");
      return render();
    }

    if (action === "toggle-sandbox") {
      const next = !state.policies.sandboxEnabled;
      state.policies.sandboxEnabled = next;
      if (state.bridgeOnline) {
        await bridgeFetch(state.client, "/api/hq/admin/policies", { method: "POST", body: { sandboxEnabled: next } }).catch(() => {});
      }
      return showToast(`🛡️ Sandbox ${next ? "aktiviert" : "deaktiviert"}`, "tap");
    }

    if (action === "verify-audit") {
      if (state.bridgeOnline) {
        const { data } = await bridgeFetch(state.client, "/api/hq/admin/audit/verify");
        state.auditValid = data.valid;
        return showToast(`⛓️ Hash-Kette geprüft: ${data.entries} Einträge ${data.valid ? "INTAKT" : "FEHLER"}`, data.valid ? "success" : "kill");
      }
      return showToast("⛓️ Lokale Hash-Kette intakt", "success");
    }

    if (action === "export-audit") {
      const jsonl = state.auditLedger.map((e) => JSON.stringify(e)).join("\n");
      const blob = new Blob([jsonl], { type: "application/x-ndjson" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "agyhq-audit-ledger.jsonl";
      a.click();
      URL.revokeObjectURL(url);
      return showToast("📥 Audit-Ledger exportiert", "success");
    }

    if (action === "trim-storage") {
      const bytes = await trimLocalCaches(state.client);
      return showToast(`🧹 128-GB Wächter: Cache auf ${Math.round(bytes / 1024)} KB gestrafft`, "success");
    }

    if (action === "load-qr") {
      if (!state.bridgeOnline) return showToast("Starte zuerst Start-AgyHQ.ps1 am PC für Live-QR.", "warn");
      const { data } = await bridgeFetch(state.client, "/api/hq/pairing-qr");
      state.pairingQrSvg = data.svg;
      state.pairingUrl = data.pairingUrl;
      return render();
    }

    if (action === "save-bridge") {
      const candPrimary = state.bridgeUrlInput.trim() || state.client.bridgeUrl;
      const candSim = state.fallbackSimUrlInput.trim();
      const checkPrimary = validateBridgeUrlSecurity(candPrimary);
      if (!checkPrimary.ok) return showToast(`⛔ ${checkPrimary.reason}`, "warn");
      const checkSim = validateBridgeUrlSecurity(candSim);
      if (!checkSim.ok) return showToast(`⛔ Fallback-URL: ${checkSim.reason}`, "warn");

      state.client.bridgeUrl = checkPrimary.normalized;
      state.client.fallbackSimUrl = checkSim.normalized;
      state.client.adminToken = state.adminTokenInput.trim();
      state.client.deviceLabel = state.deviceLabelInput.trim() || "Paul-Pixel-10a-Obsidian";
      saveClientState(state.client);
      connectLiveSse();
      return void refreshFromBridge(false);
    }

    if (action === "flush-queue") return void refreshFromBridge(false);

    // Data-attribute handlers
    const bpId = btn.getAttribute("data-blueprint");
    if (bpId) {
      const bp = state.blueprints.find((b) => b.id === bpId);
      if (bp) {
        state.missionTitle = bp.title;
        state.missionModel = bp.model || state.missionModel;
        state.missionPrompt = interpolateBlueprint(bp, state.blueprintTarget);
        showToast("🧩 Blueprint geladen", "tap");
        render();
      }
      return;
    }

    const slash = btn.getAttribute("data-slash");
    if (slash) {
      if (!state.missionPrompt.startsWith(slash)) {
        state.missionPrompt = `${slash} ${state.missionPrompt}`.trim() + " ";
      }
      triggerHaptic("tap", state.client.pixel.haptics);
      render();
      return;
    }

    const modeTag = btn.getAttribute("data-append-mode");
    if (modeTag) {
      state.missionPrompt = state.missionPrompt ? `${state.missionPrompt}\n\n${modeTag}` : `${modeTag}\n`;
      showToast(`⚡ '${modeTag}' angehängt`, "tap");
      render();
      return;
    }

    const sessFilter = btn.getAttribute("data-sess-filter");
    if (sessFilter) {
      state.sessionFilter = sessFilter;
      if (state.bridgeOnline) await refreshFromBridge(true);
      return render();
    }

    const batchToggle = btn.getAttribute("data-batch-toggle");
    if (batchToggle) {
      if (state.selectedBatchIds.includes(batchToggle)) {
        state.selectedBatchIds = state.selectedBatchIds.filter((x) => x !== batchToggle);
      } else {
        state.selectedBatchIds = [...state.selectedBatchIds, batchToggle];
      }
      return render();
    }

    const batchOp = btn.getAttribute("data-batch-op");
    if (batchOp && state.selectedBatchIds.length) {
      if (state.bridgeOnline && state.lsReachable) {
        await bridgeFetch(state.client, "/api/hq/conversations/batch", {
          method: "POST",
          body: { conversationIds: state.selectedBatchIds, operation: batchOp },
        });
        state.selectedBatchIds = [];
        await refreshFromBridge(true);
      } else {
        state.selectedBatchIds = [];
      }
      return showToast(`✅ Batch '${batchOp}' ausgeführt`, "success");
    }

    const openArt = btn.getAttribute("data-open-artifact");
    if (openArt) {
      const [convId, artName] = openArt.split("::");
      if (state.bridgeOnline) {
        const res = await bridgeFetch(state.client, `/api/hq/brain/${encodeURIComponent(convId)}/artifact/${encodeURIComponent(artName)}`).catch(() => null);
        if (res?.data?.content) {
          state.openArtifactModal = { name: artName, content: res.data.content };
          return render();
        }
      }
      const fallback = state.artifacts.find((a) => a.name === artName);
      state.openArtifactModal = { name: artName, content: fallback?.excerpt || "# Vorschau" };
      return render();
    }

    const inspectId = btn.getAttribute("data-inspect");
    if (inspectId) {
      if (state.selectedConvId === inspectId) {
        state.selectedConvId = null;
        return render();
      }
      state.selectedConvId = inspectId;
      if (state.bridgeOnline) {
        const [tr, ar] = await Promise.all([
          bridgeFetch(state.client, `/api/hq/brain/${encodeURIComponent(inspectId)}/transcript?limit=40`).catch(() => null),
          bridgeFetch(state.client, `/api/hq/brain/${encodeURIComponent(inspectId)}/artifacts`).catch(() => null),
        ]);
        state.transcriptEvents = tr?.data?.events || [];
        state.artifacts = ar?.data?.artifacts || [];
      }
      return render();
    }

    const findConv = (id) => state.conversations.find((c) => c.id === id);
    for (const [attr, key] of [["data-pin", "pinned"], ["data-star", "starred"], ["data-archive", "archived"]]) {
      const cid = btn.getAttribute(attr);
      if (cid) {
        const c = findConv(cid);
        if (!c) return;
        const patch = { [key]: !c.annotations?.[key] };
        if (state.bridgeOnline && state.lsReachable) {
          await bridgeFetch(state.client, "/api/hq/conversations/update", { method: "POST", body: { conversationId: cid, annotations: patch } });
          await refreshFromBridge(true);
        } else {
          c.annotations = { ...(c.annotations || {}), ...patch };
        }
        return showToast("Aktualisiert", "tap");
      }
    }

    const delId = btn.getAttribute("data-delete");
    if (delId) {
      if (state.confirmDeleteId !== delId) {
        state.confirmDeleteId = delId;
        return showToast("⚠️ Nochmals tippen zum endgültigen Löschen", "warn");
      }
      state.confirmDeleteId = null;
      if (state.bridgeOnline && state.lsReachable) {
        await bridgeFetch(state.client, "/api/hq/conversations/delete", { method: "POST", body: { conversationId: delId, confirmHardDelete: true } });
        await refreshFromBridge(true);
      } else {
        state.conversations = state.conversations.filter((c) => c.id !== delId);
      }
      return showToast("🗑️ Gelöscht", "kill");
    }

    const appId = btn.getAttribute("data-approve") || btn.getAttribute("data-reject");
    if (appId) {
      const decision = btn.hasAttribute("data-approve") ? "APPROVED" : "REJECTED";
      if (state.bridgeOnline) {
        await bridgeFetch(state.client, "/api/hq/admin/approvals/decide", { method: "POST", body: { id: appId, decision } });
        await refreshFromBridge(true);
      } else {
        state.approvals = state.approvals.map((a) => (a.id === appId ? { ...a, status: decision } : a));
      }
      return showToast(decision === "APPROVED" ? "✅ Freigegeben" : "⛔ Blockiert", decision === "APPROVED" ? "success" : "kill");
    }

    const skillId = btn.getAttribute("data-launch-skill");
    if (skillId) {
      const sk = SKILL_LAUNCHERS.find((s) => s.id === skillId);
      if (sk) {
        state.missionTitle = sk.title;
        state.missionPrompt = sk.prompt;
        state.activeTab = "command";
        showToast(`⚡ Skill '${sk.id}' bereit`, "tap");
        render();
      }
      return;
    }

    const mcpId = btn.getAttribute("data-toggle-mcp");
    if (mcpId) {
      const set = new Set(state.policies.lockedMcpServers || []);
      if (set.has(mcpId)) set.delete(mcpId);
      else set.add(mcpId);
      const lockedMcpServers = [...set].sort();
      state.policies.lockedMcpServers = lockedMcpServers;
      if (state.bridgeOnline) {
        await bridgeFetch(state.client, "/api/hq/admin/policies", { method: "POST", body: { lockedMcpServers } }).catch(() => {});
      }
      return render();
    }

    const presetPrompt = btn.getAttribute("data-run-preset");
    if (presetPrompt) {
      state.missionPrompt = presetPrompt;
      state.activeTab = "command";
      return render();
    }

    const pixelKey = btn.getAttribute("data-pixel-toggle");
    if (pixelKey) {
      state.client.pixel[pixelKey] = !state.client.pixel[pixelKey];
      saveClientState(state.client);
      if (pixelKey === "lockscreenDaemon") {
        syncNativeDaemon(state.client.pixel.lockscreenDaemon, "✨ Am Fühlen · Pixel 10a aktiv");
      }
      if (pixelKey === "dualSimDataSaver") {
        restartPollTimer();
      }
      return showToast(`📱 ${pixelKey}: ${state.client.pixel[pixelKey] ? "AN" : "AUS"}`, "tap");
    }
  });
}

if (typeof window !== "undefined") {
  window.__agyhqVoiceCallback = (spokenText) => {
    if (spokenText) {
      state.missionPrompt = (state.missionPrompt ? `${state.missionPrompt} ` : "") + String(spokenText);
      showToast("🎙️ Sprachbefehl übernommen", "success");
      render();
    }
  };

  window.addEventListener("DOMContentLoaded", () => {
    const url = new URL(window.location.href);
    const pair = url.searchParams.get("pair");
    const explicitBridge = url.searchParams.get("bridge");
    const explicitSim = url.searchParams.get("sim");
    const shared = url.searchParams.get("text") || url.searchParams.get("url") || url.searchParams.get("title");
    const tab = url.searchParams.get("tab");

    // Pairing data from deep links / share sheet is untrusted: it passes the same cleartext guard
    // as the manual "save-bridge" path. If any supplied URL is invalid, the whole link is dropped
    // silently — the stored token is NOT replaced, so a bad link cannot knock out a working pairing.
    const applyPairing = (safe) => {
      state.client.adminToken = safe.token;
      state.adminTokenInput = safe.token;
      if (safe.bridgeUrl) {
        state.client.bridgeUrl = safe.bridgeUrl;
        state.bridgeUrlInput = safe.bridgeUrl;
      }
      if (safe.fallbackSimUrl) {
        state.client.fallbackSimUrl = safe.fallbackSimUrl;
        state.fallbackSimUrlInput = safe.fallbackSimUrl;
      }
      saveClientState(state.client);
    };

    if (pair) {
      const originBridge =
        window.location.protocol.startsWith("http") && window.location.hostname !== "agyhq.local"
          ? window.location.origin
          : "";
      const safe = sanitizePairing({
        token: pair,
        bridgeUrl: explicitBridge || originBridge,
        fallbackSimUrl: explicitSim || "",
      });
      if (safe) applyPairing(safe);
    }

    if (shared) {
      const detectedPair = extractPairingFromText(shared);
      if (detectedPair) {
        // Security: extract pairing token from shared URL, NEVER place secret into missionPrompt!
        const safe = sanitizePairing(detectedPair);
        if (safe) {
          applyPairing(safe);
          setTimeout(() => showToast("🔗 Pairing-Link (inkl. Dual-SIM) sicher gekoppelt!", "success"), 120);
        }
      } else {
        state.missionPrompt = shared;
      }
    }

    if (tab && ["command", "sessions", "admin", "fleet", "pixel"].includes(tab)) state.activeTab = tab;
    if (pair || explicitBridge || explicitSim || shared || tab) window.history.replaceState({}, "", url.pathname);

    const root = document.getElementById("root");
    if (root) attachDelegatedListeners(root);
    render();
    void refreshFromBridge(true);
    restartPollTimer();

    if ("serviceWorker" in navigator && window.location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  });
}
