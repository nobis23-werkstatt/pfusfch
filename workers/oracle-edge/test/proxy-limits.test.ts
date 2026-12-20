import { afterEach, describe, expect, it, vi } from "vitest";
import { handleProxyRequest } from "../src/api-routes";
import { isAcceptableContentLength, MAX_PROXY_RESPONSE_BYTES, SlidingWindowLimiter } from "../src/security";

function stubUpstream(contentLength: string | null) {
  vi.stubGlobal("caches", { default: { match: vi.fn(async () => undefined), put: vi.fn(async () => undefined) } });
  const cancel = vi.fn();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{"ok":true}'));
      controller.close();
    },
    cancel,
  });
  const headers = new Headers({ "Content-Type": "application/json" });
  if (contentLength !== null) headers.set("Content-Length", contentLength);
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200, headers })));
  return { cancel };
}

async function proxy(): Promise<Response> {
  const url = new URL("https://oracle-2035-edge.demo.workers.dev/api/proxy/openalex/works");
  const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
  return handleProxyRequest(new Request(url), url, ctx, "iphash", {}, new SlidingWindowLimiter(16));
}

describe("oracle-edge proxy upstream Content-Length guard", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("accepts only absent or plain decimal lengths within the limit", () => {
    expect(isAcceptableContentLength(null, 100)).toBe(true);
    expect(isAcceptableContentLength("0", 100)).toBe(true);
    expect(isAcceptableContentLength("100", 100)).toBe(true);
    expect(isAcceptableContentLength("101", 100)).toBe(false);
    for (const bad of ["", "abc", "-1", " 12", "12 ", "0x10", "1e2", "1.5", "12,13", "99999999999999999"]) {
      expect(isAcceptableContentLength(bad, 100)).toBe(false);
    }
  });

  it("rejects a non-numeric upstream Content-Length with 502 and cancels the upstream body", async () => {
    const { cancel } = stubUpstream("abc");
    const res = await proxy();
    expect(res.status).toBe(502);
    expect(cancel).toHaveBeenCalled();
  });

  it("rejects an oversized declared length before streaming", async () => {
    const { cancel } = stubUpstream(String(MAX_PROXY_RESPONSE_BYTES + 1));
    const res = await proxy();
    expect(res.status).toBe(502);
    expect(cancel).toHaveBeenCalled();
  });

  it("passes valid responses through unchanged", async () => {
    stubUpstream("11");
    const res = await proxy();
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"ok":true}');
    expect(res.headers.get("X-Oracle-Cache")).toBe("MISS");
  });
});
