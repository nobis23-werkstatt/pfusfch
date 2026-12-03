const STORAGE_KEY = "agyhq_pixel_10a_v2";
const MAX_OUTBOX_ITEMS = 50;
const MAX_DEMO_CONVS = 40;
const MAX_AUDIT_CACHE = 80;

export const HARDWARE_PROFILE = {
  deviceModel: "pixel-10a",
  edition: "GOOGLE Pixel 10a · 128 GB · Obsidian · Dual SIM",
  screenProtector: "privacy-folie",
  networkMode: "dual-sim",
  storageBudget: "storage-128gb",
};

export const SLASH_COMMANDS = [
  { cmd: "/goal", label: "/goal", desc: "Autonomer Langläufer bis Ziel 100% erreicht" },
  { cmd: "/plan", label: "/plan", desc: "Strukturierter Schritt-für-Schritt Plan" },
  { cmd: "/boost", label: "/boost", desc: "Deep-Thinking + Multi-Perspektiven Verifikation" },
  { cmd: "/teamwork", label: "/teamwork", desc: "Multi-Agenten Team koordinieren" },
  { cmd: "/grill-me", label: "/grill-me", desc: "Design-Interview für offene Entscheidungen" },
  { cmd: "/compact", label: "/compact", desc: "Kontextfenster sauber komprimieren" },
  { cmd: "/schedule", label: "/schedule", desc: "Hintergrund-Timer oder Cron-Job planen" },
  { cmd: "/learn", label: "/learn", desc: "Lösung dauerhaft als Skill/Regel verankern" },
];

export const APPEND_ONLY_MODES = [
  { tag: "MODUS: AUTONOM", label: "⚡ MODUS: AUTONOM", desc: "Append-Only Steuerung (100% Cache-stabil)" },
  { tag: "MODUS: STRICT-REVIEW", label: "🛡️ MODUS: REVIEW", desc: "Vor jedem Schreibzugriff Rückfrage" },
  { tag: "unleashed", label: "🚀 UNLEASHED (5-Stufen)", desc: "Durchziehen + Syzygos-Endprüfung" },
];

export const SKILL_LAUNCHERS = [
  { id: "transform-it", title: "Transform-It Umbau", prompt: "Wende transform-it mit Restriktions-Matrix und transform-audit.mjs an." },
  { id: "repo-xray", title: "Repo-Xray Karte", prompt: "Führe repo-xray aus und zeige Architektur-Hotspots & Risiken." },
  { id: "auto-evolve", title: "Auto-Evolve Pipeline", prompt: "Starte auto-evolve mit harten Invarianten und Variant-Arena." },
  { id: "si-algo", title: "Souveränes Integral Gate", prompt: "Prüfe den aktuellen Stand mit si-algo (Triaden-Konsens + Syzygos)." },
  { id: "sandbox-self-heal", title: "Sandbox Self-Heal", prompt: "Führe sandbox-self-heal aus: prüfe Disk-Headroom, Locks und Geheimnis-Hygiene." },
  { id: "permission-allowlist", title: "Allowlist Härtung", prompt: "Prüfe Berechtigungen mit permission-allowlist auf gefährliche Wildcards." },
  { id: "ein-same-pro-beet", title: "Fokus-Wächter (<30m)", prompt: "Aktiviere ein-same-pro-beet und destilliere genau einen nächsten <30-Min-Schritt." },
  { id: "evolve-it", title: "Evolve-It Mutation", prompt: "Starte evolve-it: Röntgen, Engpass-Fokus, Varianten-Vergleich und Gegenprobe." },
  { id: "scale-it", title: "Scale-It ×2 Welle", prompt: "Starte /scale-it -2: Ausgangslage messen, Engpass lösen und Faktor belegen." },
  { id: "oracle-first-exploration", title: "Oracle-First BFS", prompt: "Baue ein Headless-Orakel, kalibriere 3 Fälle und suche Fallen per BFS." },
  { id: "prompt-cache-check", title: "Prompt-Cache Lint", prompt: "Prüfe Request-Aufbau mit prompt-cache-check auf Breakpoints und Zeitstempel." },
  { id: "variant-arena", title: "Variant-Arena A/B", prompt: "Vergleiche zwei Kandidaten deterministisch per variant-arena Benchmark." },
  { id: "frequenz-labor-builder", title: "Frequenz-Labor Preset", prompt: "Erzeuge ein Phasen-stabiles Klang-Preset mit Evidenzstufe A–D." },
  { id: "release-kit-builder", title: "Release-Kit Paket", prompt: "Erstelle zweisprachige Release-Metadaten ohne halluzinierte ISRCs." },
  { id: "shop-csv-analyst", title: "Shop-CSV Auswertung", prompt: "Werte Verkaufs-CSVs PII-frei und währungsgetrennt per shop-csv-analyst aus." },
  { id: "unified-memory-sync", title: "Memory-Sync Quarantäne", prompt: "Synchronisiere KI-Exporte mit Geheimnis-Quarantäne per unified-memory-sync." },
];

export const MCP_CATALOG = [
  { id: "AbletonMCP", label: "Ableton Live MCP", category: "Audio" },
  { id: "werkbank", label: "Tekno Werkbank", category: "Audio" },
  { id: "producer-pal", label: "Producer Pal", category: "Audio" },
  { id: "cloudflare_cloudflare", label: "Cloudflare Workers/D1", category: "Cloud" },
  { id: "netlify_netlify", label: "Netlify Deploy", category: "Cloud" },
  { id: "linear_linear", label: "Linear Issues", category: "PM" },
  { id: "x-connector", label: "X-Connector SEO/API", category: "Social" },
  { id: "gdrive", label: "Google Drive", category: "Workspace" },
  { id: "gmail", label: "Gmail CLI", category: "Workspace" },
  { id: "gsheets", label: "Google Sheets", category: "Workspace" },
];

export const DEFAULT_LOCAL_BLUEPRINTS = [
  {
    id: "bp_overnight_goal",
    title: "🌙 Overnight /goal Tiefenlauf",
    category: "Autonomie",
    model: "pro",
    tags: ["agyhq-pixel", "overnight", "goal"],
    template: "/goal Arbeite {{target}} vollständig inklusive Randfällen, Tests und Syzygos-Gegenprobe ab.\n\nMODUS: AUTONOM",
    defaultVars: { target: "das aktuelle Feature-Backlog" },
  },
  {
    id: "bp_transform_pivot",
    title: "🔄 Transform-It Ziel-Umbau",
    category: "Architektur",
    model: "pro",
    tags: ["agyhq-pixel", "transform-it"],
    template: "/unleashed Wende transform-it auf {{target}} an und verifiziere residual_hits=0 per transform-audit.mjs.",
    defaultVars: { target: "apps/agyhq" },
  },
  {
    id: "bp_cf_audit",
    title: "☁️ Cloudflare Worker & DO Audit",
    category: "Cloud",
    model: "flash",
    tags: ["cloudflare", "security"],
    template: "Prüfe {{target}} auf Wrangler/cf-Konfiguration, Secrets-Hygiene und Durable-Object-Limits.",
    defaultVars: { target: "workers/oracle-edge" },
  },
  {
    id: "bp_security_gate",
    title: "🛡️ Allowlist & Cache-Hygiene Gate",
    category: "Admin",
    model: "flash_lite",
    tags: ["admin", "audit"],
    template: "Prüfe {{target}} mit permission-allowlist und prompt-cache-check auf Wildcards und Zeitstempel-Leaks.",
    defaultVars: { target: "alle aktiven Skills & Rules" },
  },
  {
    id: "bp_evolve_distill",
    title: "🧬 Evolve-It Rückwärtsdestillation",
    category: "Evolution",
    model: "pro",
    tags: ["agyhq-pixel", "evolve-it"],
    template: "/evolve-it Vermiss {{target}} per Baseline, löse den höchsten Engpass ohne Invariantenbruch und führe die Gegenprobe aus.",
    defaultVars: { target: "apps/play-store-ready" },
  },
  {
    id: "bp_scale_wave",
    title: "📈 Scale-It ×2 Effizienzwelle",
    category: "Skalierung",
    model: "pro",
    tags: ["agyhq-pixel", "scale-it"],
    template: "/scale-it -2 Fokus auf {{target}} — erst messen, Engpass lösen, dann Faktor belegen.",
    defaultVars: { target: "Umfang & Effizienz" },
  },
  {
    id: "bp_oracle_bughunt",
    title: "🔮 Oracle-First Fallen-Suche",
    category: "Qualität",
    model: "pro",
    tags: ["agyhq-pixel", "oracle"],
    template: "/oracle-first-exploration Extrahiere ein schnelles Headless-Orakel für {{target}}, kalibriere 3 Fälle und prüfe Fallen per BFS.",
    defaultVars: { target: "den kritischen Kernpfad" },
  },
  {
    id: "bp_play_preflight",
    title: "📦 Play-Store AAB Preflight",
    category: "Release",
    model: "flash",
    tags: ["android", "play-store"],
    template: "Prüfe {{target}} auf targetSdk 36, Berechtigungs-Minimierung, Backup-Ausschlüsse und jarsigner-Zertifikat.",
    defaultVars: { target: "alle Android Release-Bundles" },
  },
];

/**
 * Validates that cleartext HTTP is restricted strictly to loopback, RFC1918 LAN,
 * `.local`/`.ts.net`, or Tailscale CGNAT (`100.64.0.0/10`), while public hosts require HTTPS.
 */
export function validateBridgeUrlSecurity(rawUrl) {
  const trimmed = String(rawUrl || "").trim();
  if (!trimmed) return { ok: true, normalized: "" };
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, reason: "Ungültige Bridge-URL (z. B. http://192.168.178.25:4747)" };
  }
  if (parsed.protocol === "https:") {
    return { ok: true, normalized: trimmed.replace(/\/+$/, "") };
  }
  if (parsed.protocol !== "http:") {
    return { ok: false, reason: "Nur http:// (LAN/Tailscale) oder https:// erlaubt" };
  }
  const host = parsed.hostname.toLowerCase();
  const isLoopback = host === "localhost" || host === "::1" || /^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host);
  const isRfc1918 =
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(host);
  const cgnatMatch = /^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  const isTailscaleCgnat = Boolean(cgnatMatch && Number(cgnatMatch[1]) >= 64 && Number(cgnatMatch[1]) <= 127);
  const isPrivateMdnsOrTs = host.endsWith(".local") || host.endsWith(".ts.net") || host.endsWith(".internal") || host.endsWith(".lan");

  if (isLoopback || isRfc1918 || isTailscaleCgnat || isPrivateMdnsOrTs) {
    return { ok: true, normalized: trimmed.replace(/\/+$/, "") };
  }
  return {
    ok: false,
    reason: "Unverschlüsseltes HTTP ist nur im privaten Heim-WLAN oder Tailscale-VPN erlaubt — nutze https:// für öffentliche Server.",
  };
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function interpolateBlueprint(bp, targetValue) {
  if (!bp || !bp.template) return "";
  const val = targetValue || bp.defaultVars?.target || "das aktuelle Projekt";
  return bp.template.replace(/\{\{\s*target\s*\}\}/g, val);
}

const DEMO_CONVERSATIONS = [
  {
    id: "conv_pixel_hq_live01",
    metadata: { createTime: "2026-11-28T09:05:00Z", tags: ["agyhq-pixel", "pixel-10a"] },
    annotations: { title: "agyHQ v2.0 — Google Pixel 10a Obsidian Deck", pinned: true, starred: true, archived: false, tags: ["pixel-10a", "admin"] },
    state: { summary: "✨ Am Fühlen: Transform-It auf Pixel 10a (128 GB, Dual-SIM, Privacy-Folie)", runState: "RUN_STATE_RUNNING", updateTime: new Date().toISOString() },
  },
  {
    id: "conv_edge_worker_02",
    metadata: { createTime: "2026-11-28T07:40:00Z", tags: ["cloudflare", "automation"] },
    annotations: { title: "Cloudflare EvoArenaDO Hardening", pinned: false, starred: true, archived: false, tags: ["cloudflare"] },
    state: { summary: "Worker Types & Durable Object Shards verifiziert", runState: "RUN_STATE_IDLE", updateTime: "2026-11-28T08:12:00Z" },
  },
  {
    id: "conv_ableton_werkbank_03",
    metadata: { createTime: "2026-11-27T22:25:00Z", tags: ["audio", "midi"] },
    annotations: { title: "Kokaine Variation MIDI & Tekno Werkbank", pinned: false, starred: false, archived: false, tags: ["audio"] },
    state: { summary: "144 BPM Pattern & LUFS Master-Check abgeschlossen", runState: "RUN_STATE_IDLE", updateTime: "2026-11-27T23:05:00Z" },
  },
];

export function defaultClientState() {
  const isLocalBridgeOrigin =
    typeof window !== "undefined" &&
    window.location.protocol.startsWith("http") &&
    window.location.hostname !== "agyhq.local" &&
    window.location.port === "4747";

  const initialBridge = isLocalBridgeOrigin
    ? window.location.origin
    : typeof window !== "undefined" && window.location.hostname === "agyhq.local"
      ? ""
      : "http://127.0.0.1:4747";

  return {
    bridgeUrl: initialBridge,
    fallbackSimUrl: "", // Secondary Tailscale / Tunnel URL for Dual-SIM mobile failover
    activeRoute: "primary", // "primary" | "sim-fallback"
    adminToken: "",
    deviceLabel: "Paul-Pixel-10a-Obsidian",
    pixel: {
      privacyShield: true, // Privacy-Folie High-Luminance Contrast Boost
      punchHoleSafe: true, // Top center Punch-Hole camera clearance
      obsidianOled: true, // Pitch-black P-OLED saver
      nightOps: false, // Warm Night-Light mode
      dualSimFailover: true, // Auto-switch between Wi-Fi & SIM 1 / SIM 2 Tunnel
      dualSimDataSaver: false, // Low-bandwidth polling on mobile SIM
      storage128Guard: true, // Caps local cache for 128 GB Pixel 10a
      oneHandMode: "off",
      haptics: true,
      lockscreenDaemon: false,
      quickPill: true,
    },
    outboxQueue: [],
    demoBlueprints: DEFAULT_LOCAL_BLUEPRINTS,
    demoConversations: DEMO_CONVERSATIONS,
    demoPolicies: {
      defaultModel: "pro",
      toolExecutionPolicy: "proceed-in-sandbox",
      sandboxEnabled: true,
      internetAccessPolicy: "ask",
      nonWorkspaceFileAccess: "deny",
      cacheHygieneStrict: true,
      commandAllowlist: ["git status", "git diff", "git log", "npm test", "node --test"],
      commandDenylist: ["rm -rf /", "Format-Volume", "git push --force"],
      lockedMcpServers: ["AbletonMCP", "cloudflare_cloudflare", "linear_linear", "werkbank", "x-connector"],
    },
    demoLockdown: { active: false, reason: "", updatedAt: null },
    demoApprovals: [
      {
        id: "appr_demo_cf_prod",
        createdAt: new Date().toISOString(),
        source: "worker-deploy-agent",
        command: "cf deploy --env production",
        riskTier: "ELEVATED_REVIEW",
        reason: "Cloudflare Produktiv-Deployment wartet auf Pixel-Admin-Freigabe",
        status: "PENDING",
      },
    ],
    demoAuditLedger: [
      {
        seq: 1,
        timestamp: new Date().toISOString(),
        actor: "Paul-Pixel-10a-Obsidian",
        action: "PIXEL_10A_HQ_READY",
        target: "pixel-10a-128gb",
        hash: "a94f8d21e03c7b55f4128c9901e2b3347a1290ff43018bc812399ab77c1044ef",
      },
    ],
  };
}

/**
 * Loads persisted state and migrates any legacy v1/v2 storage keys seamlessly without losing tokens or queued items.
 */
export function loadClientState(storage = typeof localStorage !== "undefined" ? localStorage : null) {
  const base = defaultClientState();
  if (!storage) return base;
  try {
    let raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i) || "";
        if (k.startsWith("agyhq_") && k !== STORAGE_KEY) {
          const legacyRaw = storage.getItem(k);
          if (legacyRaw) {
            const legacy = JSON.parse(legacyRaw);
            const migrated = {
              ...base,
              bridgeUrl: legacy.bridgeUrl || base.bridgeUrl,
              adminToken: legacy.adminToken || base.adminToken,
              outboxQueue: Array.isArray(legacy.outboxQueue) ? legacy.outboxQueue : [],
            };
            storage.setItem(STORAGE_KEY, JSON.stringify(migrated));
            storage.removeItem(k);
            return migrated;
          }
        }
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        ...base,
        ...parsed,
        pixel: { ...base.pixel, ...(parsed.pixel || {}) },
        demoPolicies: { ...base.demoPolicies, ...(parsed.demoPolicies || {}) },
      };
    }
  } catch {
    // ignore
  }
  return base;
}

/**
 * Detects pairing URLs (`http://.../?pair=...` or `agyhq://pair?bridge=...&token=...`) inside shared text
 * so secret Admin tokens never leak into `missionPrompt`.
 */
export function extractPairingFromText(rawText) {
  const text = String(rawText || "").trim();
  if (!text) return null;
  try {
    const urlMatch = text.match(/(https?:\/\/[^\s]+|agyhq:\/\/pair[^\s]*)/i);
    if (!urlMatch) return null;
    const u = new URL(urlMatch[1]);
    const token = u.searchParams.get("pair") || u.searchParams.get("token");
    if (!token) return null;
    const explicitBridge = u.searchParams.get("bridge");
    const simUrl = u.searchParams.get("sim") || "";
    const bridgeUrl = explicitBridge
      ? explicitBridge.replace(/\/+$/, "")
      : u.protocol.startsWith("http")
        ? u.origin
        : "";
    return { token, bridgeUrl, fallbackSimUrl: simUrl.replace(/\/+$/, "") };
  } catch {
    return null;
  }
}

/**
 * Gate for pairing data that arrives from outside the app (deep link, share sheet, URL params).
 * Returns normalized URLs, or null if ANY supplied bridge/fallback URL fails the cleartext guard —
 * the caller must then drop the whole pairing (token included) without applying anything.
 */
export function sanitizePairing(pairing) {
  const token = String(pairing?.token || "").trim();
  if (!token) return null;
  const bridge = validateBridgeUrlSecurity(pairing?.bridgeUrl);
  const sim = validateBridgeUrlSecurity(pairing?.fallbackSimUrl);
  if (!bridge.ok || !sim.ok) return null;
  return { token, bridgeUrl: bridge.normalized, fallbackSimUrl: sim.normalized };
}

/**
 * Saves client state while enforcing the 128 GB Storage-Lean ring-buffer budget.
 */
export function saveClientState(state) {
  try {
    const trimmed = state.pixel?.storage128Guard
      ? {
          ...state,
          outboxQueue: (state.outboxQueue || []).slice(-MAX_OUTBOX_ITEMS),
          demoConversations: (state.demoConversations || []).slice(0, MAX_DEMO_CONVS),
          demoAuditLedger: (state.demoAuditLedger || []).slice(0, MAX_AUDIT_CACHE),
        }
      : state;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore
  }
}

export function getStorageFootprintBytes() {
  try {
    let bytes = 0;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || "";
      bytes += (k.length + (localStorage.getItem(k) || "").length) * 2;
    }
    return bytes;
  } catch {
    return 0;
  }
}

export async function trimLocalCaches(clientState) {
  clientState.demoAuditLedger = clientState.demoAuditLedger.slice(0, 10);
  saveClientState(clientState);
  if (typeof caches !== "undefined") {
    const keys = await caches.keys().catch(() => []);
    await Promise.all(keys.filter((k) => k !== "agyhq-pixel10a-shell-v2").map((k) => caches.delete(k)));
  }
  return getStorageFootprintBytes();
}

export function triggerHaptic(kind = "tap", enabled = true) {
  if (!enabled || typeof navigator === "undefined" || !navigator.vibrate) return;
  try {
    if (kind === "tap") navigator.vibrate(10);
    else if (kind === "success") navigator.vibrate([14, 28, 22]);
    else if (kind === "warn") navigator.vibrate([38, 26, 38]);
    else if (kind === "kill") navigator.vibrate([85, 35, 85, 35, 120]);
  } catch {
    // ignore
  }
}

export function syncNativeDaemon(enabled, statusText) {
  if (typeof window === "undefined") return;
  const bridge = window.AgyHqNativeBridge;
  if (!bridge) return;
  try {
    if (enabled) {
      if (bridge.isRunning && bridge.isRunning()) bridge.updateTelemetry(statusText);
      else bridge.startTelemetry(statusText);
    } else {
      bridge.stopTelemetry();
    }
  } catch {
    // ignore
  }
}

export function lintPromptCacheLocal(systemPromptText, appendMessageText = "") {
  const findings = [];
  const sys = String(systemPromptText || "");
  if (/\b20\d{2}-\d{2}-\d{2}(T\d{2}:\d{2}|[\s_]\d{2}:\d{2})/.test(sys)) {
    findings.push({ level: "ERROR", msg: "Dynamischer Zeitstempel im System-Prompt → zerstört Byte-Identität!" });
  }
  if (/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i.test(sys)) {
    findings.push({ level: "ERROR", msg: "UUID im System-Prompt erkannt → verhindert cache_read_input_tokens > 0." });
  }
  if (/aktueller\s+modus\s*:/i.test(sys)) {
    findings.push({ level: "ERROR", msg: "'aktueller Modus:' im System-Prompt! Nutze Append-Only ('MODUS: AUTONOM')." });
  }
  if (appendMessageText && /^MODUS:\s+[A-Z_-]+/i.test(appendMessageText.trim())) {
    findings.push({ level: "OK", msg: "Append-Only Modus-Steuerung am Gesprächsende erkannt (Byte-stabil)." });
  }
  if (findings.length === 0) {
    findings.push({ level: "OK", msg: "Statischer Vorspann sauber — 100% Prompt-Cache-kompatibel." });
  }
  return findings;
}

export function checkCommandLocal(cmd, policies) {
  const text = String(cmd || "").trim();
  if (!text) return { tier: "SAFE_READ", allowed: true, reason: "Bereit zur Prüfung" };
  for (const d of policies?.commandDenylist || []) {
    if (d && text.toLowerCase().includes(d.toLowerCase())) {
      return { tier: "BLOCKED", allowed: false, reason: `Blockiert durch Denylist: "${d}"` };
    }
  }
  if (/\b(rm\s+-rf|Format-Volume|git\s+push\s+--force)\b/i.test(text)) {
    return { tier: "BLOCKED", allowed: false, reason: "Destruktives Kommando durch Admin-Schutz gesperrt" };
  }
  if (/\$\([^)]+\)|`[^`]+`/.test(text)) {
    return { tier: "ELEVATED_REVIEW", allowed: false, reason: "Subshell $(...) oder Backticks verhindern Auto-Approval" };
  }

  const segments = text.split(/\s*(?:&&|\|\||;|\||&|\r?\n)\s*/).filter(Boolean);
  const rank = { SAFE_READ: 0, WORKSPACE_WRITE: 1, ELEVATED_REVIEW: 2, BLOCKED: 3 };
  let worst = { tier: "SAFE_READ", allowed: true, reason: "Lese-Befehl" };

  for (const seg of segments) {
    let segRes;
    const isNetwork = /\b(curl|wget|Invoke-RestMethod|Invoke-WebRequest|ssh|scp|cf\s+deploy|npx\s+wrangler\s+deploy)\b/i.test(seg);
    if (/[<>]/.test(seg) && isNetwork) {
      // Redirection must never downgrade a network/deploy segment below ELEVATED_REVIEW.
      segRes = { tier: "ELEVATED_REVIEW", allowed: false, reason: "Netzwerk-/Deploy-Segment erfordert Freigabe" };
    } else if (/[<>]/.test(seg)) {
      segRes = { tier: "WORKSPACE_WRITE", allowed: policies?.toolExecutionPolicy !== "strict", reason: "Shell-Redirection (> / <)" };
    } else if ((policies?.commandAllowlist || []).some((a) => a && seg.toLowerCase().startsWith(a.toLowerCase()))) {
      segRes = { tier: "SAFE_READ", allowed: true, reason: "Alle Segmente in Allowlist" };
    } else if (isNetwork) {
      segRes = { tier: "ELEVATED_REVIEW", allowed: false, reason: "Netzwerk-/Deploy-Segment erfordert Freigabe" };
    } else {
      segRes = {
        tier: "WORKSPACE_WRITE",
        allowed: policies?.toolExecutionPolicy !== "strict",
        reason: `Geregelt durch Policy "${policies?.toolExecutionPolicy || "proceed-in-sandbox"}"`,
      };
    }
    if (rank[segRes.tier] > rank[worst.tier]) worst = segRes;
  }
  return worst;
}

async function fetchSingleBase(baseUrl, clientState, endpoint, { method = "GET", body = null, timeoutMs = 4000 } = {}) {
  const base = String(baseUrl || "").replace(/\/+$/, "");
  if (!base) throw new Error("Keine Bridge-URL konfiguriert");

  const controller = new AbortController();
  const t0 = performance.now();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = { "X-AgyHQ-Device": clientState.deviceLabel || "Pixel-10a" };
    if (clientState.adminToken) headers["X-AgyHQ-Token"] = clientState.adminToken;
    if (body !== null) headers["Content-Type"] = "application/json";

    const res = await fetch(`${base}${endpoint}`, {
      method,
      headers,
      ...(body !== null ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
    });
    const latencyMs = Math.max(1, Math.round(performance.now() - t0));
    const data = await res.json();
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `HTTP ${res.status}`);
      err.status = res.status;
      err.latencyMs = latencyMs;
      throw err;
    }
    return { data, latencyMs };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Sticky Dual-SIM Failover Fetch:
 * - Sticks to `sim-fallback` once active so mobile requests never stall on dead private Wi-Fi IPs!
 * - Uses crisp 1500ms probe timeout when failing over between routes.
 */
export async function bridgeFetch(clientState, endpoint, opts = {}) {
  const canFailover = Boolean(clientState.pixel?.dualSimFailover && clientState.fallbackSimUrl);
  const preferSim = canFailover && clientState.activeRoute === "sim-fallback";

  const firstUrl = preferSim ? clientState.fallbackSimUrl : clientState.bridgeUrl;
  const secondUrl = preferSim ? clientState.bridgeUrl : clientState.fallbackSimUrl;
  const firstRoute = preferSim ? "sim-fallback" : "primary";
  const secondRoute = preferSim ? "primary" : "sim-fallback";
  const firstTimeout = canFailover && secondUrl ? Math.min(opts.timeoutMs || 1500, 1500) : opts.timeoutMs || 4000;

  try {
    const res = await fetchSingleBase(firstUrl, clientState, endpoint, { ...opts, timeoutMs: firstTimeout });
    clientState.activeRoute = firstRoute;
    return res;
  } catch (firstErr) {
    if (canFailover && secondUrl && firstErr?.status !== 401 && firstErr?.status !== 423) {
      const secondRes = await fetchSingleBase(secondUrl, clientState, endpoint, {
        ...opts,
        timeoutMs: opts.timeoutMs || 3500,
      });
      clientState.activeRoute = secondRoute;
      return secondRes;
    }
    throw firstErr;
  }
}

export function openBridgeSse(clientState, onEvent) {
  const activeBase =
    clientState.activeRoute === "sim-fallback" && clientState.fallbackSimUrl
      ? clientState.fallbackSimUrl
      : clientState.bridgeUrl;
  if (typeof EventSource === "undefined" || !activeBase || !clientState.adminToken) {
    return null;
  }
  const base = String(activeBase).replace(/\/+$/, "");
  const url = `${base}/api/hq/stream?token=${encodeURIComponent(clientState.adminToken)}`;
  try {
    const es = new EventSource(url);
    for (const evtName of ["hello", "heartbeat", "lockdown", "approval_queued", "approval_decided", "conversation_created", "conversations_batch"]) {
      es.addEventListener(evtName, (ev) => {
        try {
          onEvent(evtName, JSON.parse(ev.data));
        } catch {
          // ignore
        }
      });
    }
    return es;
  } catch {
    return null;
  }
}
