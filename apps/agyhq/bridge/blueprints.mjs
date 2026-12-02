/**
 * Declarative Admin Macro Blueprints & Batch Session Processor.
 * Provides data-driven scaling ("1 mechanism, N manifestations") without code duplication.
 */

export const DEFAULT_BLUEPRINTS = [
  {
    id: "bp_overnight_goal",
    title: "🌙 Overnight /goal Tiefenlauf",
    category: "Autonomie",
    model: "pro",
    tags: ["agyhq-mobile", "overnight", "goal"],
    template: "/goal Arbeite {{target}} vollständig inklusive Randfällen, Tests und Syzygos-Gegenprobe ab.\n\nMODUS: AUTONOM",
    defaultVars: { target: "das aktuelle Feature-Backlog" },
  },
  {
    id: "bp_scale_wave",
    title: "📈 Scale-It ×2 Effizienzwelle",
    category: "Skalierung",
    model: "pro",
    tags: ["agyhq-mobile", "scale-it"],
    template: "/unleashed /scale-it -2 Fokus auf {{target}} — erst messen, Engpass lösen, dann Gegenprobe.",
    defaultVars: { target: "Durchsatz & Tragfähigkeit" },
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
    id: "bp_ableton_check",
    title: "🎛️ Ableton & Tekno Werkbank Check",
    category: "Audio",
    model: "flash",
    tags: ["audio", "ableton"],
    template: "Prüfe das aktuelle Set in {{target}} auf Headroom, Clip-Phasenlage und MIDI-Struktur.",
    defaultVars: { target: "Ableton Live / Werkbank" },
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
    id: "bp_x_campaign",
    title: "📣 X-Connector SEO Post-Prüfung",
    category: "Social",
    model: "flash_lite",
    tags: ["x-connector", "seo"],
    template: "Prüfe Entwurf für {{target}} per x_seo_audit auf <=280 gewichtete Zeichen und Link-Hygiene (dry_run: true).",
    defaultVars: { target: "Release-Ankündigung" },
  },
];

/**
 * Interpolates `{{var}}` placeholders in a blueprint template safely.
 */
export function renderBlueprintPrompt(blueprint, vars = {}) {
  if (!blueprint || typeof blueprint.template !== "string") return "";
  const merged = { ...(blueprint.defaultVars || {}), ...vars };
  return blueprint.template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_m, key) =>
    merged[key] !== undefined ? String(merged[key]) : `{{${key}}}`
  );
}

/**
 * Executes atomic batch annotation updates across multiple Antigravity conversations.
 */
export async function executeBatchConversationAction(callLs, lsConfig, { conversationIds = [], operation, tag = "" }) {
  const ids = Array.isArray(conversationIds)
    ? [...new Set(conversationIds.map(String).filter(Boolean))].slice(0, 50)
    : [];

  if (ids.length === 0) {
    return { processed: 0, succeeded: [], failed: [] };
  }

  const patchMap = {
    archive: { archived: true },
    unarchive: { archived: false },
    pin: { pinned: true },
    unpin: { pinned: false },
    star: { starred: true },
    unstar: { starred: false },
    tag: tag ? { tags: [String(tag)] } : null,
  };

  const annotations = patchMap[operation];
  if (!annotations) {
    throw new Error(`Unbekannte Batch-Operation: ${operation}`);
  }

  const succeeded = [];
  const failed = [];

  await Promise.all(
    ids.map(async (conversationId) => {
      try {
        await callLs(lsConfig, "UpdateConversation", { conversationId, annotations });
        succeeded.push(conversationId);
      } catch (err) {
        failed.push({ conversationId, error: err instanceof Error ? err.message : String(err) });
      }
    })
  );

  return {
    operation,
    processed: ids.length,
    succeeded,
    failed,
  };
}
