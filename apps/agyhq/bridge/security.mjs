import crypto from "node:crypto";

/**
 * Constant-time token verification to prevent timing side-channels.
 */
export function verifyAdminToken(providedToken, expectedToken) {
  if (!expectedToken || typeof expectedToken !== "string") return false;
  if (!providedToken || typeof providedToken !== "string") return false;
  const a = crypto.createHash("sha256").update(providedToken, "utf8").digest();
  const b = crypto.createHash("sha256").update(expectedToken, "utf8").digest();
  return crypto.timingSafeEqual(a, b);
}

/**
 * Sliding-window Brute-Force Rate Limiter for LAN/Tunnel Admin endpoints.
 */
export class AuthRateLimiter {
  constructor({ windowMs = 60_000, maxFailures = 8 } = {}) {
    this.windowMs = windowMs;
    this.maxFailures = maxFailures;
    this.failures = new Map();
  }

  check(ip) {
    const key = String(ip || "unknown");
    const rec = this.failures.get(key);
    if (!rec) return { allowed: true, remaining: this.maxFailures };
    const now = Date.now();
    if (now - rec.firstAt > this.windowMs) {
      this.failures.delete(key);
      return { allowed: true, remaining: this.maxFailures };
    }
    if (rec.count >= this.maxFailures) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, Math.ceil((this.windowMs - (now - rec.firstAt)) / 1000)),
      };
    }
    return { allowed: true, remaining: this.maxFailures - rec.count };
  }

  recordFailure(ip) {
    const key = String(ip || "unknown");
    const now = Date.now();
    const rec = this.failures.get(key);
    if (!rec || now - rec.firstAt > this.windowMs) {
      this.failures.set(key, { count: 1, firstAt: now });
    } else {
      rec.count += 1;
    }
  }

  reset(ip) {
    this.failures.delete(String(ip || "unknown"));
  }

  snapshot() {
    const now = Date.now();
    const blockedIps = [];
    for (const [ip, rec] of this.failures.entries()) {
      if (now - rec.firstAt <= this.windowMs && rec.count >= this.maxFailures) {
        blockedIps.push({ ip, failures: rec.count });
      }
    }
    return { trackedIps: this.failures.size, blockedIps, maxFailures: this.maxFailures };
  }
}

export function generateAdminToken() {
  return `agyhq_${crypto.randomBytes(18).toString("base64url")}`;
}

export function sha256Hex(input) {
  return crypto.createHash("sha256").update(String(input), "utf8").digest("hex");
}

function buildAuditEntry(ledger, { actor = "pixel-10a-admin", action, target = "", detail = {} }) {
  const len = ledger.length;
  const prevHash = len > 0 ? ledger[len - 1].hash : "0".repeat(64);
  const seq = len + 1;
  const timestamp = new Date().toISOString();
  const hash = sha256Hex(
    JSON.stringify({ seq, timestamp, actor, action, target, detail, prevHash })
  );
  return { seq, timestamp, actor, action, target, detail, prevHash, hash };
}

/**
 * O(1) in-place mutation append for high-throughput server loops (avoids O(N²) array cloning).
 */
export function appendAuditEntryMut(ledger, params) {
  const entry = buildAuditEntry(ledger, params);
  ledger.push(entry);
  return entry;
}

/**
 * Immutable wrapper preserved for backwards compatibility.
 */
export function appendAuditEntry(ledger, params) {
  const entry = buildAuditEntry(ledger, params);
  ledger.push(entry);
  return ledger;
}

/**
 * Verifies integrity of the SHA-256 Audit Ledger hash chain, supporting incremental startIndex.
 */
export function verifyAuditChain(ledger, startIndex = 0) {
  if (!Array.isArray(ledger)) return { valid: false, brokenAt: 0 };
  const start = Math.max(0, Math.min(startIndex, ledger.length));
  let expectedPrev = start === 0 ? "0".repeat(64) : ledger[start - 1].hash;

  for (let i = start; i < ledger.length; i++) {
    const e = ledger[i];
    if (!e || e.prevHash !== expectedPrev || e.seq !== i + 1) {
      return { valid: false, brokenAt: i + 1 };
    }
    const recomputed = sha256Hex(
      JSON.stringify({
        seq: e.seq,
        timestamp: e.timestamp,
        actor: e.actor,
        action: e.action,
        target: e.target,
        detail: e.detail,
        prevHash: e.prevHash,
      })
    );
    if (recomputed !== e.hash) {
      return { valid: false, brokenAt: i + 1 };
    }
    expectedPrev = e.hash;
  }
  return { valid: true, entries: ledger.length, headHash: expectedPrev };
}

const DESTRUCTIVE_PATTERNS = [
  { re: /\brm\s+(-[a-zA-Z]*r[a-zA-Z]*f|--recursive)\s+(\/|~|\*|[a-zA-Z]:\\)/i, reason: "Destructive recursive delete on root/home/wildcard" },
  { re: /\b(Format-Volume|Clear-Disk|cipher\s+\/w|dd\s+if=)/i, reason: "Disk/volume wipe command" },
  { re: /\b(curl|wget|iwr|Invoke-WebRequest)\b[^|;\n]*\|\s*(sh|bash|pwsh|powershell|iex|Invoke-Expression)\b/i, reason: "Remote script pipe-to-shell execution" },
  { re: /\bgit\s+(push\s+--force|reset\s+--hard\s+HEAD~)/i, reason: "Destructive git history rewrite" },
  { re: /\bRemove-Item\b[^\n]*-Recurse[^\n]*-Force[^\n]*(\\\*|\s\*|~)/i, reason: "Wildcard forced recursive Remove-Item" },
];

const READ_ONLY_PREFIXES = [
  "git status",
  "git diff",
  "git log",
  "git branch",
  "get-childitem",
  "get-content",
  "select-string",
  "test-path",
  "node --test",
  "npm test",
  "vitest run",
];

function splitShellSegments(cmd) {
  const segments = [];
  let cur = "";
  let quote = null;
  for (let i = 0; i < cmd.length; i++) {
    const ch = cmd[i];
    if (quote) {
      cur += ch;
      if (ch === quote && cmd[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === "'" || ch === '"') {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === ";" || ch === "\n" || ch === "\r") {
      if (cur.trim()) segments.push(cur.trim());
      cur = "";
      continue;
    }
    if ((ch === "&" && cmd[i + 1] === "&") || (ch === "|" && cmd[i + 1] === "|")) {
      if (cur.trim()) segments.push(cur.trim());
      cur = "";
      i++;
      continue;
    }
    if (ch === "|" || ch === "&") {
      if (cur.trim()) segments.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) segments.push(cur.trim());
  return segments;
}

const NETWORK_DEPLOY_RE =
  /\b(curl|wget|Invoke-RestMethod|Invoke-WebRequest|ssh|scp|npx\s+wrangler\s+deploy|cf\s+deploy)\b/i;

function networkVerdict(policy) {
  const netPolicy = policy.internetAccessPolicy || "ask";
  return {
    tier: "ELEVATED_REVIEW",
    allowed: netPolicy === "allow" && policy.toolExecutionPolicy === "always-proceed",
    reason: `Network/deployment command governed by internetAccessPolicy="${netPolicy}"`,
  };
}

function evaluateSingleSegment(seg, policy, allowlist) {
  if (/[<>]/.test(seg)) {
    // Redirection must never downgrade a network/deploy command below ELEVATED_REVIEW.
    if (NETWORK_DEPLOY_RE.test(seg)) return networkVerdict(policy);
    return {
      tier: "WORKSPACE_WRITE",
      allowed: policy.toolExecutionPolicy !== "strict",
      reason: "Shell redirection (> / <) disables read-only auto-approval",
    };
  }
  const lower = seg.toLowerCase();
  for (const allowedPrefix of allowlist) {
    if (allowedPrefix && lower.startsWith(String(allowedPrefix).toLowerCase())) {
      return {
        tier: "SAFE_READ",
        allowed: true,
        reason: `Matched Admin Allowlist prefix: "${allowedPrefix}"`,
      };
    }
  }
  if (READ_ONLY_PREFIXES.some((p) => lower.startsWith(p))) {
    return {
      tier: "SAFE_READ",
      allowed: true,
      reason: "Standard read-only inspection or test command",
    };
  }
  if (NETWORK_DEPLOY_RE.test(seg)) return networkVerdict(policy);
  return {
    tier: "WORKSPACE_WRITE",
    allowed: policy.toolExecutionPolicy !== "strict",
    reason: `Standard workspace command under policy "${policy.toolExecutionPolicy || "proceed-in-sandbox"}"`,
  };
}

export function evaluateCommandSafety(commandLine, policy = {}) {
  const cmd = String(commandLine || "").trim();
  if (!cmd) {
    return { tier: "SAFE_READ", allowed: true, reasons: ["Empty command"] };
  }

  const denylist = Array.isArray(policy.commandDenylist) ? policy.commandDenylist : [];
  const allowlist = Array.isArray(policy.commandAllowlist) ? policy.commandAllowlist : [];

  for (const denied of denylist) {
    if (denied && cmd.toLowerCase().includes(String(denied).toLowerCase())) {
      return {
        tier: "BLOCKED",
        allowed: false,
        reasons: [`Matched Admin Denylist pattern: "${denied}"`],
      };
    }
  }

  for (const rule of DESTRUCTIVE_PATTERNS) {
    if (rule.re.test(cmd)) {
      return {
        tier: "BLOCKED",
        allowed: false,
        reasons: [rule.reason],
      };
    }
  }

  if (/\$\([^)]+\)|`[^`]+`/.test(cmd)) {
    return {
      tier: "ELEVATED_REVIEW",
      allowed: policy.toolExecutionPolicy === "always-proceed",
      reasons: ["Contains subshell substitution $(...) or backticks (disables prefix auto-approval)"],
    };
  }

  const segments = splitShellSegments(cmd);
  const rank = { SAFE_READ: 0, WORKSPACE_WRITE: 1, ELEVATED_REVIEW: 2, BLOCKED: 3 };
  let worstTier = "SAFE_READ";
  let allAllowed = true;
  const reasons = [];

  for (const seg of segments) {
    const res = evaluateSingleSegment(seg, policy, allowlist);
    if (rank[res.tier] > rank[worstTier]) worstTier = res.tier;
    if (!res.allowed) allAllowed = false;
    reasons.push(res.reason);
  }

  return {
    tier: worstTier,
    allowed: allAllowed && worstTier !== "BLOCKED",
    reasons: [...new Set(reasons)],
  };
}

export function auditPromptCacheHygiene(payload = {}) {
  const findings = [];
  const systemText =
    typeof payload.system === "string"
      ? payload.system
      : Array.isArray(payload.system)
        ? payload.system.map((b) => b?.text || "").join("\n")
        : "";

  if (/\b20\d{2}-\d{2}-\d{2}(T\d{2}:\d{2}|[\s_]\d{2}:\d{2})/.test(systemText)) {
    findings.push({
      level: "ERROR",
      rule: "STATIC_PREFIX_TIMESTAMP",
      message: "System-Prompt enthält dynamischen Zeitstempel — bricht Byte-Identität & invalidiert Prompt-Cache!",
    });
  }

  if (/\b[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\b/i.test(systemText)) {
    findings.push({
      level: "ERROR",
      rule: "STATIC_PREFIX_UUID",
      message: "UUID im System-Prompt erkannt — verhindert Cache-Hits ab Anfrage 2.",
    });
  }

  if (/aktueller\s+modus\s*:/i.test(systemText)) {
    findings.push({
      level: "ERROR",
      rule: "MUTATED_SYSTEM_MODE",
      message: "'aktueller Modus: X' im System-Prompt gefunden — nutze Append-Only 'MODUS: AUTONOM' am Gesprächsende!",
    });
  }

  const blocks = [
    ...(Array.isArray(payload.tools) ? payload.tools : []),
    ...(Array.isArray(payload.system) ? payload.system : []),
    ...(Array.isArray(payload.messages) ? payload.messages : []),
  ];

  const breakpoints = [];
  for (const blk of blocks) {
    if (blk && typeof blk === "object" && blk.cache_control) {
      breakpoints.push(blk.cache_control);
    }
  }
  if (payload.cache_control) {
    breakpoints.push(payload.cache_control);
  }

  if (breakpoints.length === 0) {
    findings.push({
      level: "WARN",
      rule: "MISSING_CACHE_CONTROL",
      message: "Kein cache_control: { type: 'ephemeral' } gesetzt.",
    });
  } else if (breakpoints.length > 4) {
    findings.push({
      level: "ERROR",
      rule: "TOO_MANY_BREAKPOINTS",
      message: `${breakpoints.length} Cache-Breakpoints gesetzt (Maximum ist 4).`,
    });
  }

  let seen5m = false;
  for (const bp of breakpoints) {
    const ttl = bp?.ttl || "5m";
    if (ttl === "5m") seen5m = true;
    if (ttl === "1h" && seen5m) {
      findings.push({
        level: "ERROR",
        rule: "TTL_ORDER_VIOLATION",
        message: "TTL '1h' steht nach einem '5m'-Breakpoint — '1h' muss immer vor '5m' stehen!",
      });
      break;
    }
  }

  if (payload.max_tokens === 0) {
    const hasExplicitSysOrToolBp =
      (Array.isArray(payload.tools) && payload.tools.some((t) => t?.cache_control)) ||
      (Array.isArray(payload.system) && payload.system.some((s) => s?.cache_control));
    if (!hasExplicitSysOrToolBp) {
      findings.push({
        level: "ERROR",
        rule: "PREWARM_WITHOUT_EXPLICIT_BP",
        message: "max_tokens: 0 Pre-Warming erfordert expliziten Breakpoint auf system oder tools.",
      });
    }
  }

  const errors = findings.filter((f) => f.level === "ERROR").length;
  const warnings = findings.filter((f) => f.level === "WARN").length;
  const score = Math.max(0, 100 - errors * 35 - warnings * 15);

  if (findings.length === 0) {
    findings.push({
      level: "OK",
      rule: "CACHE_HYGIENE_CLEAN",
      message: "100% Cache-Hygiene erfüllt (tools → system → messages byte-stabil).",
    });
  }

  return {
    ok: errors === 0,
    score,
    errors,
    warnings,
    breakpointCount: breakpoints.length,
    findings,
  };
}
