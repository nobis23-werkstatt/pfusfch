export interface PromptCacheFinding {
  level: "ERROR" | "WARN" | "INFO";
  msg: string;
}

export interface CacheControl {
  type: "ephemeral";
  ttl?: "5m" | "1h";
}

export interface CacheableBlock {
  type?: string;
  text?: string;
  name?: string;
  cache_control?: CacheControl;
  [k: string]: unknown;
}

export interface PromptRequestLike {
  model?: string;
  cache_control?: CacheControl;
  tools?: CacheableBlock[];
  system?: string | CacheableBlock[];
  messages?: Array<{ role: string; content: string | CacheableBlock[] }>;
}

export interface UsageRecordLike {
  input_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
  cache_creation?: { ephemeral_1h_input_tokens?: number };
  usage?: Omit<UsageRecordLike, "usage">;
}

const MAX_BREAKPOINTS = 4;
const CHARS_PER_TOKEN = 4;

const MIN_TOKENS: Array<[RegExp, number]> = [
  [/^(opus-5-5|opus-5|sonnet-5-5|haiku-5-5|fable-5(-[12])?|mythos-5(-[12])?)$/, 512],
  [/^(sonnet-5|opus-4-8|sonnet-4(-[56])?|opus-4(-1)?)$/, 1024],
  [/^(opus-4-7|mythos-preview)$/, 2048],
  [/^(opus-4-[56]|haiku-4-5|gemini-.*)$/, 4096],
];

const READ_FACTOR: Array<[RegExp, number]> = [
  [/^(fable|mythos)-5-[12]$/, 0.025],
  [/^(opus|sonnet)-5-5$/, 0.05],
];

const VOLATILE: Array<[RegExp, string]> = [
  [/\b\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/, "Zeitstempel"],
  [/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i, "UUID"],
  [/\b(heute ist|today is|current (date|time))\b/i, "Datumsangabe"],
  [/\bMath\.random|Date\.now\(/, "Nicht-deterministischer Seed"],
];

export function normalizeModelId(id = ""): string {
  return String(id)
    .toLowerCase()
    .replace(/^.*claude-/, "")
    .replace(/-\d{8}$/, "")
    .replace(/\[.*\]$/, "");
}

export function getMinCacheTokens(model?: string): number | null {
  const norm = normalizeModelId(model);
  return MIN_TOKENS.find(([re]) => re.test(norm))?.[1] ?? null;
}

export function getCacheReadFactor(model?: string): number {
  const norm = normalizeModelId(model);
  return READ_FACTOR.find(([re]) => re.test(norm))?.[1] ?? 0.1;
}

export function auditPromptCache(
  body: PromptRequestLike,
  modelOverride?: string
): { findings: PromptCacheFinding[]; estimatedPrefixTokens: number; cacheableRatio: number } {
  const findings: PromptCacheFinding[] = [];
  const add = (level: PromptCacheFinding["level"], msg: string) => findings.push({ level, msg });

  const blocks: Array<{ where: string; block: CacheableBlock; text: string }> = [];
  (body.tools ?? []).forEach((t, i) =>
    blocks.push({ where: `tools[${i}]`, block: t, text: JSON.stringify(t) })
  );
  if (typeof body.system === "string") {
    blocks.push({ where: "system", block: {}, text: body.system });
  } else {
    (body.system ?? []).forEach((b, i) =>
      blocks.push({ where: `system[${i}]`, block: b, text: typeof b === "string" ? b : JSON.stringify(b) })
    );
  }
  (body.messages ?? []).forEach((m, i) => {
    if (typeof m.content === "string") {
      blocks.push({ where: `messages[${i}]`, block: {}, text: m.content });
    } else {
      (m.content ?? []).forEach((b, j) =>
        blocks.push({ where: `messages[${i}].content[${j}]`, block: b, text: JSON.stringify(b) })
      );
    }
  });

  if (body.tools && body.tools.length > 1) {
    const names = body.tools.map((t) => String(t.name ?? ""));
    const sorted = [...names].sort();
    if (names.some((n, idx) => n !== sorted[idx])) {
      add("WARN", "Tool-Liste ist nicht alphabetisch sortiert – instabile Reihenfolge gefährdet Cache-Hits.");
    }
  }

  const auto = !!body.cache_control;
  const bps = blocks.filter((b) => !!b.block.cache_control);
  if (!auto && bps.length === 0) {
    add("WARN", "Kein cache_control – Caching ist aus.");
  }
  const slots = bps.length + (auto ? 1 : 0);
  if (slots > MAX_BREAKPOINTS) {
    add("ERROR", `${slots} Breakpoints > ${MAX_BREAKPOINTS} → API antwortet 400.`);
  }

  let seen5m: string | null = null;
  for (const b of bps) {
    const ttl = b.block.cache_control?.ttl ?? "5m";
    if (ttl === "5m" && !seen5m) seen5m = b.where;
    if (ttl === "1h" && seen5m) {
      add("ERROR", `${b.where} hat ttl 1h nach 5m-Breakpoint ${seen5m} – längere TTL muss vorne stehen.`);
    }
  }

  const lastIdx = bps.length ? blocks.indexOf(bps[bps.length - 1]) : -1;
  const prefixSlice = auto && !bps.length ? blocks.filter((x) => !x.where.startsWith("messages")) : blocks.slice(0, lastIdx + 1);
  for (const b of prefixSlice) {
    for (const [re, what] of VOLATILE) {
      if (re.test(b.text)) {
        add("WARN", `${what} in ${b.where} vor Breakpoint – ändert Präfix bei jeder Anfrage.`);
      }
    }
  }

  const totalChars = blocks.reduce((s, b) => s + b.text.length, 0);
  const prefixChars = prefixSlice.reduce((s, b) => s + b.text.length, 0);
  const estimatedPrefixTokens = Math.round(prefixChars / CHARS_PER_TOKEN);
  const min = getMinCacheTokens(modelOverride ?? body.model);
  if (min !== null && (auto || bps.length) && estimatedPrefixTokens < min) {
    add("WARN", `Präfix ≈ ${estimatedPrefixTokens} Token < Minimum ${min} – wird nicht gecacht.`);
  }

  return {
    findings,
    estimatedPrefixTokens,
    cacheableRatio: totalChars > 0 ? Number((prefixChars / totalChars).toFixed(3)) : 0,
  };
}

export function computeUsageReport(records: UsageRecordLike[], model?: string) {
  const rf = getCacheReadFactor(model);
  const stats = { n: 0, input: 0, read: 0, w5: 0, w1: 0, misses: 0, rewrites: 0 };
  let prevWrote = false;
  for (const rec of records) {
    const u = rec.usage ?? rec;
    if (typeof u.input_tokens !== "number") continue;
    stats.n++;
    const read = u.cache_read_input_tokens ?? 0;
    const created = u.cache_creation_input_tokens ?? 0;
    const w1 = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    stats.input += u.input_tokens;
    stats.read += read;
    stats.w1 += w1;
    stats.w5 += created - w1;
    if (!read && !created) stats.misses++;
    if (created && !read && prevWrote) stats.rewrites++;
    prevWrote = created > 0 && !read;
  }
  const total = stats.input + stats.read + stats.w5 + stats.w1;
  const cost = stats.input + stats.w5 * 1.25 + stats.w1 * 2 + stats.read * rf;
  return {
    ...stats,
    total,
    readFactor: rf,
    hitRate: total ? stats.read / total : 0,
    costFactor: total ? cost / total : 1,
  };
}
