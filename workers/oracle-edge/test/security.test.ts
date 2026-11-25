import { describe, expect, it } from "vitest";
import {
  buildSafeProxyUrl,
  createByteLimitedStream,
  hashClientIp,
  PayloadTooLargeError,
  readBoundedJson,
  resolveAllowedOrigin,
  sanitizeArenaId,
  sanitizeArenaRecordPayload,
  SlidingWindowLimiter,
  verifyWriteToken,
} from "../src/security";

describe("oracle-edge security & abuse protection", () => {
  it("allows same-origin, Capacitor, localhost, and own workers.dev origins while blocking foreign origins", () => {
    const reqOrigin = "https://oracle-2035-edge.demo.workers.dev";

    expect(resolveAllowedOrigin(null, reqOrigin).allowed).toBe(true);
    expect(resolveAllowedOrigin(reqOrigin, reqOrigin).allowed).toBe(true);
    expect(resolveAllowedOrigin("capacitor://localhost", reqOrigin).allowed).toBe(true);
    expect(resolveAllowedOrigin("http://localhost:5173", reqOrigin).allowed).toBe(true);
    expect(resolveAllowedOrigin("https://preview-oracle-2035-edge.demo.workers.dev", reqOrigin).allowed).toBe(true);

    const evil = resolveAllowedOrigin("https://evil-scraper.example.com", reqOrigin);
    expect(evil.allowed).toBe(false);
    expect(evil.corsHeaders["Access-Control-Allow-Origin"]).toBeUndefined();
  });

  it("prevents path traversal, double-slash, userinfo, and prefix escape in science proxy", () => {
    const valid = buildSafeProxyUrl("pubchem", "/compound/name/aspirin/JSON", "?MaxRecords=3");
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.url).toBe("https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/aspirin/JSON?MaxRecords=3");
    }

    expect(buildSafeProxyUrl("unknown", "/foo", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "/../../admin", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "/%2e%2e/%2e%2e/secret", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "//evil.com/steal", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "/@evil.com", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "/\\..\\secret", "").ok).toBe(false);
    expect(buildSafeProxyUrl("pubchem", "/" + "a".repeat(300), "").ok).toBe(false);
  });

  it("enforces sliding-window rate limits with Retry-After and bounded memory", () => {
    const limiter = new SlidingWindowLimiter(4);
    expect(limiter.check("ip1", 2, 60_000, 1000).allowed).toBe(true);
    expect(limiter.check("ip1", 2, 60_000, 2000).allowed).toBe(true);

    const blocked = limiter.check("ip1", 2, 60_000, 3000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBe(58);

    // Resets cleanly after window expires
    expect(limiter.check("ip1", 2, 60_000, 62_000).allowed).toBe(true);
  });

  it("verifies write tokens fail-closed in constant time via SHA-256", async () => {
    expect(await verifyWriteToken(null, undefined)).toBe(false);
    expect(await verifyWriteToken("top-secret-token", undefined)).toBe(false);
    expect(await verifyWriteToken(null, "top-secret-token")).toBe(false);
    expect(await verifyWriteToken("wrong", "top-secret-token")).toBe(false);
    expect(await verifyWriteToken("top-secret-token", "top-secret-token")).toBe(true);
  });

  it("rejects oversized JSON request bodies and prototype-pollution keys", async () => {
    const huge = new Request("https://oracle.local/api/arena/record", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pad: "x".repeat(20_000) }),
    });
    await expect(readBoundedJson(huge, 1024)).rejects.toBeInstanceOf(PayloadTooLargeError);

    const raw = JSON.parse('{"version":"1.2.0","__proto__":{"polluted":true},"notes":"ok"}');
    const clean = sanitizeArenaRecordPayload(raw);
    expect(clean.version).toBe("1.2.0");
    expect(Object.prototype.hasOwnProperty.call(clean, "__proto__")).toBe(false);
  });

  it("aborts upstream proxy streams that exceed maximum byte cap", async () => {
    const source = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(600));
        controller.enqueue(new Uint8Array(600));
        controller.close();
      },
    });
    const limited = createByteLimitedStream(source, 1000);
    const reader = limited.getReader();
    await reader.read();
    await expect(reader.read()).rejects.toBeInstanceOf(PayloadTooLargeError);
  });

  it("hashes client IPs pseudonymously and validates arena shard IDs", async () => {
    const h1 = await hashClientIp("203.0.113.42", "2026-11-25");
    const h2 = await hashClientIp("203.0.113.42", "2026-11-26");
    expect(h1).toHaveLength(16);
    expect(h1).not.toBe(h2);

    expect(sanitizeArenaId("ws_alpha-01")).toBe("ws_alpha-01");
    expect(sanitizeArenaId("../bad/id")).toBe("public-sandbox");
  });
});
