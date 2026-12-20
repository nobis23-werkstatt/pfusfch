export interface ProviderConfig {
  baseUrl: string;
  cacheTtlSeconds: number;
}

export const PROVIDERS: Record<string, ProviderConfig> = {
  pubchem: { baseUrl: "https://pubchem.ncbi.nlm.nih.gov/rest/pug", cacheTtlSeconds: 3600 },
  chembl: { baseUrl: "https://www.ebi.ac.uk/chembl/api/data", cacheTtlSeconds: 3600 },
  uniprot: { baseUrl: "https://rest.uniprot.org", cacheTtlSeconds: 3600 },
  alphafold: { baseUrl: "https://alphafold.ebi.ac.uk/api", cacheTtlSeconds: 86400 },
  openfda: { baseUrl: "https://api.fda.gov", cacheTtlSeconds: 1800 },
  clinicaltrials: { baseUrl: "https://clinicaltrials.gov/api/v2", cacheTtlSeconds: 1800 },
  openalex: { baseUrl: "https://api.openalex.org", cacheTtlSeconds: 1800 },
  europepmc: { baseUrl: "https://www.ebi.ac.uk/europepmc/webservices/rest", cacheTtlSeconds: 1800 },
  arxiv: { baseUrl: "https://export.arxiv.org/api", cacheTtlSeconds: 1800 },
};

export const MAX_PROXY_PATH_LEN = 256;
export const MAX_PROXY_QUERY_LEN = 512;
export const MAX_PROXY_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MiB hard ceiling
export const MAX_PROXY_REDIRECTS = 3; // upstream hops, each re-validated against the provider allowlist
export const MAX_ARENA_BODY_BYTES = 16 * 1024; // 16 KiB hard ceiling
export const ARENA_RING_BUFFER_SIZE = 25;
export const ALARM_INTERVAL_MS = 60_000; // 60s minimum interval
export const MAX_AUTO_TICKS_PER_SESSION = 12; // Hard billing cap per activation

const STATIC_ALLOWED_ORIGINS = new Set([
  "capacitor://localhost",
  "ionic://localhost",
  "https://localhost",
  "http://localhost",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:4173",
]);

const OWN_WORKERS_DEV_PATTERN = /^https:\/\/([a-z0-9-]+-)?oracle-2035-edge\.[a-z0-9-]+\.workers\.dev$/i;
const ARENA_ID_PATTERN = /^[a-zA-Z0-9_-]{3,40}$/;

export const BASE_SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(self), microphone=(), geolocation=(), payment=()",
  "Cross-Origin-Resource-Policy": "cross-origin",
};

export function resolveAllowedOrigin(
  originHeader: string | null,
  requestOrigin: string
): { allowed: boolean; corsHeaders: Record<string, string> } {
  if (!originHeader) {
    return { allowed: true, corsHeaders: {} };
  }
  const normalized = originHeader.trim();
  const isAllowed =
    normalized === requestOrigin ||
    STATIC_ALLOWED_ORIGINS.has(normalized) ||
    OWN_WORKERS_DEV_PATTERN.test(normalized);

  if (!isAllowed) {
    return { allowed: false, corsHeaders: {} };
  }

  return {
    allowed: true,
    corsHeaders: {
      "Access-Control-Allow-Origin": normalized,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Oracle-Workspace, X-Oracle-Token",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    },
  };
}

export function sanitizeArenaId(raw: string | null | undefined): string {
  if (!raw) return "public-sandbox";
  const trimmed = raw.trim();
  return ARENA_ID_PATTERN.test(trimmed) ? trimmed : "public-sandbox";
}

function hasUnsafePathTokens(input: string): boolean {
  if (/[\x00-\x1f\x7f\\@]/.test(input)) return true;
  if (input.includes("..") || input.includes("//")) return true;
  if (/%2e/i.test(input) || /%2f%2f/i.test(input) || /%5c/i.test(input) || /%00/i.test(input)) {
    return true;
  }
  try {
    const decoded = decodeURIComponent(input);
    if (/[\x00-\x1f\x7f\\@]/.test(decoded)) return true;
    if (decoded.includes("..") || decoded.includes("//")) return true;
  } catch {
    return true;
  }
  return false;
}

export function buildSafeProxyUrl(
  providerKey: string,
  rawSubPath: string,
  rawSearch: string
): { ok: true; url: string; cacheTtlSeconds: number } | { ok: false; status: number; error: string } {
  const provider = PROVIDERS[providerKey];
  if (!provider) {
    return { ok: false, status: 400, error: `Unknown provider: ${providerKey}` };
  }
  if (rawSubPath.length > MAX_PROXY_PATH_LEN || rawSearch.length > MAX_PROXY_QUERY_LEN) {
    return { ok: false, status: 414, error: "Proxy path or query exceeds maximum allowed length." };
  }
  if (hasUnsafePathTokens(rawSubPath) || /[\x00-\x1f\x7f]/.test(rawSearch)) {
    return { ok: false, status: 400, error: "Unsafe path traversal or control characters rejected." };
  }

  const normalizedSubPath = rawSubPath === "" ? "" : rawSubPath.startsWith("/") ? rawSubPath : `/${rawSubPath}`;
  const base = new URL(provider.baseUrl);
  const basePrefix = base.pathname.replace(/\/$/, "");
  const combinedPath = `${basePrefix}${normalizedSubPath}`;

  let target: URL;
  try {
    target = new URL(combinedPath, base.origin);
    target.search = rawSearch;
  } catch {
    return { ok: false, status: 400, error: "Malformed proxy URL." };
  }

  if (
    target.protocol !== "https:" ||
    target.origin !== base.origin ||
    target.username !== "" ||
    target.password !== "" ||
    (basePrefix !== "" && target.pathname !== basePrefix && !target.pathname.startsWith(`${basePrefix}/`))
  ) {
    return { ok: false, status: 400, error: "Upstream URL escaped allowed provider prefix." };
  }

  return { ok: true, url: target.toString(), cacheTtlSeconds: provider.cacheTtlSeconds };
}

const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export function isRedirectStatus(status: number): boolean {
  return REDIRECT_STATUSES.has(status);
}

/**
 * Validates an upstream `Location` header against the same provider allowlist as the original
 * request: HTTPS, same provider origin, inside the provider path prefix, no credentials, and the
 * resulting path/query must pass `buildSafeProxyUrl` again. Anything else is rejected so a
 * redirecting upstream can never turn the proxy into an open relay.
 */
export function resolveSafeRedirect(
  providerKey: string,
  currentUrl: string,
  locationHeader: string | null
): { ok: true; url: string } | { ok: false; status: number; error: string } {
  const provider = PROVIDERS[providerKey];
  if (!provider) {
    return { ok: false, status: 400, error: `Unknown provider: ${providerKey}` };
  }
  if (!locationHeader || locationHeader.trim() === "" || /[\x00-\x1f\x7f\\]/.test(locationHeader)) {
    return { ok: false, status: 502, error: "Upstream redirect without a valid Location header." };
  }

  let target: URL;
  try {
    target = new URL(locationHeader.trim(), currentUrl);
  } catch {
    return { ok: false, status: 502, error: "Upstream redirect Location is malformed." };
  }

  const base = new URL(provider.baseUrl);
  const basePrefix = base.pathname.replace(/\/$/, "");
  if (
    target.protocol !== "https:" ||
    target.origin !== base.origin ||
    target.username !== "" ||
    target.password !== "" ||
    (basePrefix !== "" && target.pathname !== basePrefix && !target.pathname.startsWith(`${basePrefix}/`))
  ) {
    return { ok: false, status: 502, error: "Upstream redirect left the allowed provider scope." };
  }

  const rebuilt = buildSafeProxyUrl(providerKey, target.pathname.slice(basePrefix.length), target.search);
  if (!rebuilt.ok) {
    return { ok: false, status: 502, error: "Upstream redirect target rejected by proxy policy." };
  }
  return { ok: true, url: rebuilt.url };
}

/**
 * Upstream `Content-Length` must be absent or a plain decimal byte count within the limit.
 * Values like "abc", "-1", " 12 ", "0x10" or "1e6" are protocol violations and are rejected.
 */
export function isAcceptableContentLength(raw: string | null, maxBytes: number): boolean {
  if (raw === null) return true;
  if (!/^\d{1,16}$/.test(raw)) return false;
  return Number(raw) <= maxBytes;
}

export async function hashClientIp(ip: string, saltDate: string): Promise<string> {
  const data = new TextEncoder().encode(`oracle-edge-v2:${saltDate}:${ip}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  const bytes = new Uint8Array(digest);
  let hex = "";
  for (let i = 0; i < 8; i++) {
    hex += bytes[i]!.toString(16).padStart(2, "0");
  }
  return hex;
}

export function extractPresentedToken(request: Request): string | null {
  const xToken = request.headers.get("X-Oracle-Token");
  if (xToken && xToken.trim() !== "") return xToken.trim();
  const auth = request.headers.get("Authorization");
  if (auth && auth.toLowerCase().startsWith("bearer ")) {
    const bearer = auth.slice(7).trim();
    return bearer || null;
  }
  return null;
}

export async function verifyWriteToken(
  presentedToken: string | null,
  expectedSecret: string | undefined
): Promise<boolean> {
  if (!expectedSecret || expectedSecret.trim() === "" || !presentedToken || presentedToken.trim() === "") {
    return false;
  }
  const encoder = new TextEncoder();
  const [providedDigest, expectedDigest] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(presentedToken.trim())),
    crypto.subtle.digest("SHA-256", encoder.encode(expectedSecret.trim())),
  ]);

  const a = new Uint8Array(providedDigest);
  const b = new Uint8Array(expectedDigest);
  let diff = a.byteLength ^ b.byteLength;
  const len = Math.min(a.byteLength, b.byteLength);
  for (let i = 0; i < len; i++) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export class SlidingWindowLimiter {
  private readonly buckets = new Map<string, { count: number; resetAtMs: number }>();
  private readonly maxEntries: number;

  constructor(maxEntries = 2048) {
    this.maxEntries = maxEntries;
  }

  check(key: string, limit: number, windowMs: number, nowMs = Date.now()): RateLimitDecision {
    const existing = this.buckets.get(key);
    if (!existing || nowMs >= existing.resetAtMs) {
      if (this.buckets.size >= this.maxEntries) {
        const oldestKey = this.buckets.keys().next().value;
        if (oldestKey !== undefined) this.buckets.delete(oldestKey);
      }
      this.buckets.set(key, { count: 1, resetAtMs: nowMs + windowMs });
      return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterSec: 0 };
    }

    if (existing.count >= limit) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAtMs - nowMs) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }

    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, limit - existing.count),
      retryAfterSec: 0,
    };
  }
}

export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Payload exceeds maximum size of ${maxBytes} bytes.`);
    this.name = "PayloadTooLargeError";
  }
}

export async function readBoundedJson<T = Record<string, unknown>>(
  request: Request,
  maxBytes = MAX_ARENA_BODY_BYTES
): Promise<T> {
  const contentLength = request.headers.get("Content-Length");
  if (contentLength !== null) {
    const parsedLen = Number(contentLength);
    if (!Number.isFinite(parsedLen) || parsedLen < 0 || parsedLen > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!request.body) {
    throw new SyntaxError("Empty JSON body.");
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel("Payload too large");
          throw new PayloadTooLargeError(maxBytes);
        }
        chunks.push(value);
      }
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }

  const text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(merged);
  return JSON.parse(text) as T;
}

const FORBIDDEN_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeValue(val: unknown, depth: number): unknown {
  if (depth > 3) return "[truncated]";
  if (val === null || typeof val === "boolean") return val;
  if (typeof val === "number") return Number.isFinite(val) ? val : null;
  if (typeof val === "string") return val.slice(0, 512);
  if (Array.isArray(val)) {
    return val.slice(0, 25).map((item) => sanitizeValue(item, depth + 1));
  }
  if (typeof val === "object") {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(val as Record<string, unknown>).slice(0, 20);
    for (const [k, v] of entries) {
      if (FORBIDDEN_KEYS.has(k) || k.length > 64) continue;
      out[k] = sanitizeValue(v, depth + 1);
    }
    return out;
  }
  return undefined;
}

export function sanitizeArenaRecordPayload(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new TypeError("Arena record payload must be a JSON object.");
  }
  return sanitizeValue(raw, 0) as Record<string, unknown>;
}

export function createByteLimitedStream(
  source: ReadableStream<Uint8Array>,
  maxBytes = MAX_PROXY_RESPONSE_BYTES
): ReadableStream<Uint8Array> {
  let transferred = 0;
  return source.pipeThrough(
    new TransformStream<Uint8Array, Uint8Array>({
      transform(chunk, controller) {
        transferred += chunk.byteLength;
        if (transferred > maxBytes) {
          controller.error(new PayloadTooLargeError(maxBytes));
          return;
        }
        controller.enqueue(chunk);
      },
    })
  );
}
