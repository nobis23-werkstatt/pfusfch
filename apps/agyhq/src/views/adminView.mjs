import { checkCommandLocal, escapeHtml, lintPromptCacheLocal } from "../hqClient.mjs";

export function renderAdminView(state) {
  const p = state.policies;
  const pendingApprovals = state.approvals.filter((a) => a.status === "PENDING");
  const cmdAudit = checkCommandLocal(state.cmdProbeInput, p);
  const cacheFindings = lintPromptCacheLocal(state.cacheProbeSys, state.cacheProbeMsg);
  const diag = state.diagnostics;

  return `
    <div class="card danger-card">
      <div class="card-title red">
        <span>🛑 EMERGENCY KILL-SWITCH & DEVICE REVOKE</span>
        <span class="badge ${state.lockdown.active ? "err" : "running"}">${state.lockdown.active ? "LOCKED" : "ARMED READY"}</span>
      </div>
      <div style="font-size:12px; color:#e2e8f0;">
        Friert sofort alle neuen Remote-Konversationen, Batch-Läufe und Löschbefehle ein (<code>READ_ONLY_LOCKDOWN</code>).
      </div>
      <div class="grid-2">
        <button type="button" data-click="kill-toggle" class="btn-danger ${state.killArmed || state.lockdown.active ? "armed" : ""}">
          ${
            state.lockdown.active
              ? "🔓 Lockdown aufheben"
              : state.killArmed
                ? "🛑 JETZT LOCKDOWN!"
                : "🛑 Kill-Switch scharfmachen"
          }
        </button>
        <button type="button" data-click="revoke-sessions" class="btn-ghost">
          🔑 Alle Geräte trennen & Token neu
        </button>
      </div>
    </div>

    <div class="card accent-card">
      <div class="card-title">
        <span>🛂 REMOTE APPROVAL GATE (${pendingApprovals.length} OFFEN)</span>
      </div>
      ${
        pendingApprovals.length === 0
          ? `<div style="font-size:12px; color:var(--text-muted);">Keine offenen Hochrisiko-Befehle in der Warteschlange.</div>`
          : pendingApprovals
              .map(
                (a) => `
                <div class="row-item">
                  <div class="row-top">
                    <span class="badge warn">${escapeHtml(a.riskTier)}</span>
                    <span style="font-family:var(--font-mono); font-size:10px; color:var(--text-muted);">${escapeHtml(a.source)}</span>
                  </div>
                  <div style="font-family:var(--font-mono); font-size:11px; color:var(--accent); word-break:break-all;">
                    $ ${escapeHtml(a.command)}
                  </div>
                  <div style="font-size:11px; color:var(--text-muted);">${escapeHtml(a.reason)}</div>
                  <div class="grid-2" style="margin-top:4px;">
                    <button type="button" class="btn-primary" data-approve="${escapeHtml(a.id)}">✓ Freigeben</button>
                    <button type="button" class="btn-danger" data-reject="${escapeHtml(a.id)}">✕ Blockieren</button>
                  </div>
                </div>`
              )
              .join("")
      }
    </div>

    <div class="card">
      <div class="card-title">
        <span>🔮 HEADLESS ORAKEL-EXPLORER (BFS)</span>
        <button type="button" class="btn-ghost" data-click="run-oracle-bfs">▶ Pfad & Fallen suchen</button>
      </div>
      ${
        state.oracleReport
          ? `<div style="font-family:var(--font-mono); font-size:11px; color:var(--emerald);">
               ✓ Kürzester Pfad (${state.oracleReport.shortestPath.length} Schritte in ${state.oracleReport.elapsedMs}ms · ${state.oracleReport.statesExplored} Zustände):<br/>
               <span style="color:var(--text-main);">${escapeHtml(state.oracleReport.shortestPath.join(" → "))}</span>
             </div>
             <div class="log-stream" style="max-height:110px;">
               ${state.oracleReport.traps
                 .map(
                   (t) => `<div class="log-line"><strong style="color:#ff8ca0;">[FALLE]</strong> ${escapeHtml(t.action)} — ${escapeHtml(t.reason)} (${t.hits}×)</div>`
                 )
                 .join("")}
             </div>`
          : `<div style="font-size:11px; color:var(--text-muted);">Durchsucht den kompletten Pixel-10a Zustandsraum (Dual-SIM, Lockdown, Rate-Limit, Approval-Gate) headless auf Fallen & kürzesten Zielpfad.</div>`
      }
    </div>

    <div class="card">
      <div class="card-title">
        <span>🖥️ HOST-PC & BRUTE-FORCE TELEMETRIE</span>
        <button type="button" class="btn-ghost" data-click="load-diagnostics">↻ Messen</button>
      </div>
      ${
        diag
          ? `<div class="grid-3">
               <div class="stat-box">
                 <div class="stat-val">${diag.host.cpus}C</div>
                 <div class="stat-lbl">${escapeHtml(diag.host.platform)}</div>
               </div>
               <div class="stat-box">
                 <div class="stat-val">${Math.round((diag.host.freeMemMb / 1024) * 10) / 10}G</div>
                 <div class="stat-lbl">RAM frei</div>
               </div>
               <div class="stat-box">
                 <div class="stat-val">${diag.bridgeProcess.rssMb}MB</div>
                 <div class="stat-lbl">Bridge RSS</div>
               </div>
             </div>
             <div style="font-family:var(--font-mono); font-size:10px; color:var(--text-muted);">
               SSE-Geräte verbunden: ${diag.bridgeProcess.sseDevices.length} · Gesperrte Angreifer-IPs: ${diag.rateLimit.blockedIps.length}
             </div>`
          : `<div style="font-size:11px; color:var(--text-muted);">Tippe auf „↻ Messen“ für Live-CPU/RAM/SSE-Diagnose deines PCs.</div>`
      }
    </div>

    <div class="card">
      <div class="card-title"><span>🛡️ SANDBOX & EXECUTION POLICIES</span></div>
      <label style="font-size:11px; color:var(--text-muted);">
        Tool Execution Policy
        <select data-policy-select="toolExecutionPolicy" style="margin-top:4px;">
          <option value="proceed-in-sandbox" ${p.toolExecutionPolicy === "proceed-in-sandbox" ? "selected" : ""}>proceed-in-sandbox (Empfohlen)</option>
          <option value="request-review" ${p.toolExecutionPolicy === "request-review" ? "selected" : ""}>request-review (Manuelle Bestätigung)</option>
          <option value="strict" ${p.toolExecutionPolicy === "strict" ? "selected" : ""}>strict (Nur Allowlist Lese-Befehle)</option>
          <option value="always-proceed" ${p.toolExecutionPolicy === "always-proceed" ? "selected" : ""}>always-proceed (Unleashed)</option>
        </select>
      </label>

      <div class="grid-2">
        <label style="font-size:11px; color:var(--text-muted);">
          Internet-Zugriff
          <select data-policy-select="internetAccessPolicy" style="margin-top:4px;">
            <option value="ask" ${p.internetAccessPolicy === "ask" ? "selected" : ""}>ask</option>
            <option value="allow" ${p.internetAccessPolicy === "allow" ? "selected" : ""}>allow</option>
            <option value="deny" ${p.internetAccessPolicy === "deny" ? "selected" : ""}>deny</option>
          </select>
        </label>
        <label style="font-size:11px; color:var(--text-muted);">
          Non-Workspace Files
          <select data-policy-select="nonWorkspaceFileAccess" style="margin-top:4px;">
            <option value="deny" ${p.nonWorkspaceFileAccess === "deny" ? "selected" : ""}>deny</option>
            <option value="ask" ${p.nonWorkspaceFileAccess === "ask" ? "selected" : ""}>ask</option>
            <option value="allow" ${p.nonWorkspaceFileAccess === "allow" ? "selected" : ""}>allow</option>
          </select>
        </label>
      </div>

      <div class="toggle-row">
        <div>
          <div style="font-size:12px; font-weight:600;">OS Terminal Sandbox erzwingen</div>
          <div style="font-size:10px; color:var(--text-muted);">Standard Sandbox Mode zuerst</div>
        </div>
        <button type="button" class="switch ${p.sandboxEnabled ? "on" : ""}" data-click="toggle-sandbox"></button>
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span>🔍 COMMAND ALLOWLIST / DENYLIST LIVE-CHECK</span></div>
      <input id="inp-cmd-probe" data-bind-live="cmdProbeInput" class="mono" value="${escapeHtml(state.cmdProbeInput)}" placeholder="Shell-Befehl testen..." />
      <div id="cmd-audit-out" style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <span class="badge ${cmdAudit.tier === "BLOCKED" ? "err" : cmdAudit.tier === "SAFE_READ" ? "running" : "warn"}">${escapeHtml(cmdAudit.tier)}</span>
        <span style="font-size:11px; color:var(--text-muted); font-family:var(--font-mono);">${escapeHtml(cmdAudit.reason)}</span>
      </div>
    </div>

    <div class="card">
      <div class="card-title"><span>⚡ PROMPT-CACHE-HYGIENE AUDITOR</span></div>
      <textarea id="inp-cache-sys" data-bind-live="cacheProbeSys" class="mono" rows="2" placeholder="System-Prompt auf Zeitstempel/UUID prüfen...">${escapeHtml(state.cacheProbeSys)}</textarea>
      <input id="inp-cache-msg" data-bind-live="cacheProbeMsg" class="mono" value="${escapeHtml(state.cacheProbeMsg)}" placeholder="Letzte Message (z. B. MODUS: AUTONOM)" />
      <div id="cache-audit-out" style="display:flex; flex-direction:column; gap:4px;">
        ${cacheFindings
          .map(
            (f) => `
            <div style="font-family:var(--font-mono); font-size:11px; color:${
              f.level === "ERROR" ? "#ff6b81" : "var(--emerald)"
            };">
              [${f.level}] ${escapeHtml(f.msg)}
            </div>`
          )
          .join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>⛓️ SHA-256 ADMIN AUDIT LEDGER</span>
        <div style="display:flex; gap:6px; align-items:center;">
          <span class="badge ${state.auditValid ? "running" : "err"}">${state.auditValid ? "CHAIN INTACT" : "BROKEN"}</span>
          <button type="button" class="btn-ghost" data-click="verify-audit">Prüfen</button>
          <button type="button" class="btn-ghost" data-click="export-audit">JSONL ↓</button>
        </div>
      </div>
      <div class="log-stream">
        ${state.auditLedger
          .slice(0, 15)
          .map(
            (e) => `
            <div class="log-line">
              <strong>#${e.seq} ${escapeHtml(e.action)}</strong> · ${escapeHtml(e.actor)}<br/>
              <span style="color:var(--text-muted);">sha256:${escapeHtml(String(e.hash || "").slice(0, 22))}…</span>
            </div>`
          )
          .join("")}
      </div>
    </div>
  `;
}
