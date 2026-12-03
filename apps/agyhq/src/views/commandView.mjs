import { APPEND_ONLY_MODES, SLASH_COMMANDS, escapeHtml } from "../hqClient.mjs";

export function renderCommandView(state) {
  const pendingCount = state.approvals.filter((a) => a.status === "PENDING").length;
  const feelingCount = state.conversations.filter((c) => c?.state?.runState === "RUN_STATE_RUNNING").length;

  return `
    <div class="grid-3">
      <div class="stat-box">
        <div class="stat-val">${feelingCount}</div>
        <div class="stat-lbl">✨ Am Fühlen</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${pendingCount}</div>
        <div class="stat-lbl">Freigaben offen</div>
      </div>
      <div class="stat-box">
        <div class="stat-val">${state.latencyMs !== null ? `${state.latencyMs}ms` : "QUEUE"}</div>
        <div class="stat-lbl">${state.sseConnected ? "SSE Push Live" : `Outbox (${state.client.outboxQueue.length})`}</div>
      </div>
    </div>

    <div class="card accent-card">
      <div class="card-title">
        <span>⚡ NEUE MISSION / DIREKTSTEUERUNG</span>
        <span class="badge ${state.missionModel === "pro" ? "running" : "idle"}">MODEL: ${escapeHtml(state.missionModel.toUpperCase())}</span>
      </div>

      <div class="grid-2">
        <input id="inp-mission-title" data-bind="missionTitle" placeholder="Optionaler Missions-Titel..." value="${escapeHtml(state.missionTitle)}" />
        <select id="sel-mission-model" data-action="change-model">
          <option value="pro" ${state.missionModel === "pro" ? "selected" : ""}>Pro (Deep Reasoning)</option>
          <option value="flash" ${state.missionModel === "flash" ? "selected" : ""}>Flash (Schnell & UI)</option>
          <option value="flash_lite" ${state.missionModel === "flash_lite" ? "selected" : ""}>Flash-Lite (Triage)</option>
        </select>
      </div>

      <textarea id="inp-mission-prompt" data-bind="missionPrompt" rows="4" placeholder="Anweisung an Antigravity eingeben, per Blueprint füllen oder diktieren...">${escapeHtml(state.missionPrompt)}</textarea>

      <input id="inp-mission-tags" data-bind="missionTags" class="mono" placeholder="Tags (Komma-getrennt)" value="${escapeHtml(state.missionTags)}" />

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button type="button" data-click="voice-dictate" style="flex:0 0 auto;">
          ${state.dictating ? "🔴 Höre zu..." : "🎙️ Diktat"}
        </button>
        <button type="button" data-click="copy-prompt" class="btn-ghost" style="flex:0 0 auto;" title="Prompt in Zwischenablage kopieren">
          📋 Kopieren
        </button>
        <button type="button" data-click="save-blueprint" class="btn-ghost" style="flex:0 0 auto;" title="Als Makro-Blueprint speichern">
          💾 Makro+
        </button>
        <button type="button" data-click="dispatch-mission" class="btn-primary" style="flex:1; min-width:110px;">
          🚀 Senden
        </button>
      </div>
      <div style="font-size:10px; color:var(--text-muted); font-family:var(--font-mono);">
        Cache-Hygiene aktiv: Statischer Vorspann bleibt unberührt · Modellwechsel = neue Session.
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>🧩 ADMIN MAKRO-BLUEPRINTS ({{target}})</span>
      </div>
      <input id="inp-bp-target" data-bind="blueprintTarget" class="mono" placeholder="Ziel-Variable {{target}} (z. B. apps/agyhq oder workers/oracle-edge)" value="${escapeHtml(state.blueprintTarget)}" />
      <div class="grid-2">
        ${state.blueprints
          .map(
            (bp) => `
            <button type="button" class="chip" data-blueprint="${escapeHtml(bp.id)}" title="${escapeHtml(bp.template)}">
              ${escapeHtml(bp.title)}
            </button>`
          )
          .join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span>🎯 1-TAP SLASH-WORKFLOWS</span></div>
      <div class="chips-scroll">
        ${SLASH_COMMANDS.map(
          (s) => `
          <button type="button" class="chip" data-slash="${escapeHtml(s.cmd)}" title="${escapeHtml(s.desc)}">
            ${escapeHtml(s.label)}
          </button>`
        ).join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span>🧬 APPEND-ONLY MODUS-STEUERUNG (CACHE-SAFE)</span></div>
      <div class="chips-scroll">
        ${APPEND_ONLY_MODES.map(
          (m) => `
          <button type="button" class="chip" data-append-mode="${escapeHtml(m.tag)}" title="${escapeHtml(m.desc)}">
            ${escapeHtml(m.label)}
          </button>`
        ).join("")}
      </div>
    </div>
  `;
}
