import { HARDWARE_PROFILE, MCP_CATALOG, SKILL_LAUNCHERS, escapeHtml, getStorageFootprintBytes } from "../hqClient.mjs";

export function renderFleetView(state) {
  const lockedSet = new Set(state.policies?.lockedMcpServers || []);
  const presets =
    state.scheduledPresets.length > 0
      ? state.scheduledPresets
      : [
          {
            id: "sched_xray",
            title: "Morning Repo-Xray & Test Triage",
            cron: "0 8 * * *",
            model: "flash",
            enabled: true,
            prompt: "Führe repo-xray und die Test-Suite aus und fasse Risiken kurz zusammen.",
          },
          {
            id: "sched_heal",
            title: "Nightly Sandbox Self-Heal & Cache Audit",
            cron: "30 2 * * *",
            model: "flash_lite",
            enabled: true,
            prompt: "Prüfe temp/lock Artefakte, Speicher-Headroom und Prompt-Cache-Hygiene.",
          },
        ];

  return `
    <div class="card accent-card">
      <div class="card-title"><span>🚀 1-TAP SKILL LAUNCHER (${SKILL_LAUNCHERS.length})</span></div>
      <div class="grid-2">
        ${SKILL_LAUNCHERS.map(
          (sk) => `
          <button type="button" class="chip" style="padding:10px;" data-launch-skill="${escapeHtml(sk.id)}">
            ⚡ ${escapeHtml(sk.title)}
          </button>`
        ).join("")}
      </div>
    </div>

    <div class="card">
      <div class="card-title">
        <span>🔌 MCP-SERVER VORAB-FIXIERUNG (CACHE-REGEL #3)</span>
      </div>
      <div style="font-size:11px; color:var(--text-muted);">
        MCP-Server vor Session-Start fixieren statt mittendrin umzuschalten — schützt deterministische Tool-Sortierung.
      </div>
      ${MCP_CATALOG.map((m) => {
        const active = lockedSet.has(m.id);
        return `
          <div class="toggle-row">
            <div>
              <div style="font-size:12px; font-weight:600;">${escapeHtml(m.label)}</div>
              <div style="font-size:10px; font-family:var(--font-mono); color:var(--text-muted);">${escapeHtml(m.id)} · ${escapeHtml(m.category)}</div>
            </div>
            <button type="button" class="switch ${active ? "on" : ""}" data-toggle-mcp="${escapeHtml(m.id)}"></button>
          </div>`;
      }).join("")}
    </div>

    <div class="card">
      <div class="card-title"><span>⏱️ CRON & HINTERGRUND-AUTOMATIONEN</span></div>
      ${presets
        .map(
          (pr) => `
          <div class="row-item">
            <div class="row-top">
              <div>
                <div class="row-title">${escapeHtml(pr.title)}</div>
                <div class="row-meta"><span>CRON: ${escapeHtml(pr.cron)}</span><span>MODEL: ${escapeHtml(pr.model)}</span></div>
              </div>
              <button type="button" class="btn-ghost" data-run-preset="${escapeHtml(pr.prompt)}">▶ Laden</button>
            </div>
          </div>`
        )
        .join("")}
    </div>
  `;
}

export function renderPixelView(state) {
  const p = state.client.pixel;
  const footprintKb = Math.max(1, Math.round((getStorageFootprintBytes() / 1024) * 10) / 10);

  return `
    <div class="card accent-card">
      <div class="card-title">
        <span>📱 ${escapeHtml(HARDWARE_PROFILE.edition)}</span>
        <span class="badge running">ACTUA 120Hz</span>
      </div>

      ${[
        ["privacyShield", "Privacy-Folie High-Luminance Boost", "Gleicht die ~30% Abdunklung deiner Blickschutzfolie mit Reinweiß-Kontrast & starken Kanten aus"],
        ["punchHoleSafe", "Pixel 10a Punch-Hole Safe-Zone", "Hält die obere Mitte unter der Frontkamera garantiert frei von Bedienelementen"],
        ["obsidianOled", "Obsidian True-Black P-OLED (#000000)", "Passend zum schwarzen Obsidian-Gehäuse — spart massiv Akku"],
        ["dualSimFailover", "Dual-SIM Auto-Failover (WLAN ↔ SIM 1/2)", "Schaltet bei WLAN-Abbruch nahtlos auf deine Mobilfunk-/Tailscale-Route um"],
        ["dualSimDataSaver", "Dual-SIM Mobilfunk-Datensparmodus", "Reduziert Hintergrund-Traffic unterwegs auf SIM 1 / SIM 2"],
        ["storage128Guard", "128-GB Storage-Lean Wächter", "Begrenzt lokalen Cache & Outbox automatisch (schlanker <1,2 MB Footprint)"],
        ["haptics", "Pixel Crisp Haptics", "Knackiges haptisches Feedback bei Freigaben, Missionen & Lockdown"],
        ["lockscreenDaemon", "Android Sperrbildschirm („✨ Am Fühlen“)", "Zeigt aktive Agenten-Läufe live als laufende Pixel-Benachrichtigung"],
        ["quickPill", "Schwebende Daumen-Schnellpille (⚡)", "Sofortzugriff auf Diktat & Lockdown aus jedem Tab"],
        ["nightOps", "Bernstein Nachtlicht-Modus", "Augenschonendes Warm-Orange für späte Sessions"],
      ]
        .map(
          ([key, title, sub]) => `
          <div class="toggle-row">
            <div>
              <div style="font-size:12px; font-weight:700;">${title}</div>
              <div style="font-size:10px; color:var(--text-muted);">${sub}</div>
            </div>
            <button type="button" class="switch ${p[key] ? "on" : ""}" data-pixel-toggle="${key}"></button>
          </div>`
        )
        .join("")}

      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding-top:4px;">
        <span style="font-family:var(--font-mono); font-size:11px; color:var(--text-muted);">
          128-GB Wächter · Lokaler Cache: <strong>${footprintKb} KB</strong>
        </span>
        <button type="button" class="btn-ghost" data-click="trim-storage">🧹 Cache leeren</button>
      </div>

      <label style="font-size:11px; color:var(--text-muted); margin-top:4px;">
        Einhand-Daumenzone (6,3" Actua Display)
        <select id="sel-one-hand" data-action="one-hand" style="margin-top:4px;">
          <option value="off" ${p.oneHandMode === "off" ? "selected" : ""}>Vollbild (Standard für 6,3")</option>
          <option value="right" ${p.oneHandMode === "right" ? "selected" : ""}>Rechte Daumenzone</option>
          <option value="left" ${p.oneHandMode === "left" ? "selected" : ""}>Linke Daumenzone</option>
        </select>
      </label>
    </div>

    <div class="card">
      <div class="card-title">
        <span>📷 PRIVACY-SAFE PAIRING QR & DUAL-SIM ROUTING</span>
        <button type="button" class="btn-ghost" data-click="load-qr">QR laden</button>
      </div>

      ${
        state.pairingQrSvg
          ? `<div style="display:flex; flex-direction:column; align-items:center; gap:6px; padding:10px; background:#ffffff; border-radius:12px; border:2px solid var(--accent);">
               <div style="width:180px; height:180px;">${state.pairingQrSvg}</div>
               <div style="font-family:var(--font-mono); font-size:10px; color:#02060d; font-weight:700; word-break:break-all; text-align:center;">
                 Schwarz-auf-Weiß Hochkontrast (scanbar trotz Privacy-Folie)<br/>
                 ${escapeHtml(state.pairingUrl || "")}
               </div>
             </div>`
          : ""
      }

      <label style="font-size:11px; color:var(--text-muted);">
        Primäre Bridge URL (Heim-WLAN)
        <input id="inp-bridge-url" data-bind="bridgeUrlInput" class="mono" style="margin-top:4px;" value="${escapeHtml(state.bridgeUrlInput)}" placeholder="http://192.168.178.25:4747" />
      </label>

      <label style="font-size:11px; color:var(--text-muted);">
        Dual-SIM Fallback URL (SIM 1 / SIM 2 Tailscale oder Tunnel)
        <input id="inp-sim-url" data-bind="fallbackSimUrlInput" class="mono" style="margin-top:4px;" value="${escapeHtml(state.fallbackSimUrlInput)}" placeholder="http://100.x.y.z:4747 (optional)" />
      </label>

      <label style="font-size:11px; color:var(--text-muted);">
        Admin Security Token (X-AgyHQ-Token)
        <input id="inp-admin-token" data-bind="adminTokenInput" type="password" class="mono" style="margin-top:4px;" value="${escapeHtml(state.adminTokenInput)}" placeholder="agyhq_..." />
      </label>

      <label style="font-size:11px; color:var(--text-muted);">
        Geräte-Kennung im SHA-256 Audit-Log
        <input id="inp-device-label" data-bind="deviceLabelInput" class="mono" style="margin-top:4px;" value="${escapeHtml(state.deviceLabelInput)}" />
      </label>

      <div class="grid-2">
        <button type="button" data-click="save-bridge" class="btn-primary">🔌 Speichern & Koppeln</button>
        <button type="button" data-click="flush-queue" class="btn-ghost">
          📡 Outbox senden (${state.client.outboxQueue.length})
        </button>
      </div>
    </div>
  `;
}
