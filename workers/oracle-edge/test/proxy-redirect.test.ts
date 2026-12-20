import { afterEach, describe, expect, it, vi } from "vitest";
import { handleProxyRequest } from "../src/api-routes";
import { MAX_PROXY_REDIRECTS, resolveSafeRedirect, SlidingWindowLimiter } from "../src/security";

const PUBCHEM = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/aspirin/JSON";

function redirect(location: string, status = 302): Response {
  return new Response(null, { status, headers: { Location: location } });
}

function stubEdgeCache(): void {
  vi.stubGlobal("caches", {
    default: {
      match: vi.fn(async () => undefined),
      put: vi.fn(async () => undefined),
    },
  });
}

async function proxy(path: string): Promise<Response> {
  const url = new URL(`https://oracle-2035-edge.demo.workers.dev${path}`);
  const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;
  return handleProxyRequest(new Request(url), url, ctx, "iphash", {}, new SlidingWindowLimiter(16));
}

describe("oracle-edge proxy redirect allowlist", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("accepts relative and absolute redirects that stay inside the provider prefix", () => {
    const rel = resolveSafeRedirect("pubchem", PUBCHEM, "/rest/pug/compound/cid/2244/JSON?x=1");
    expect(rel).toEqual({ ok: true, url: "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/JSON?x=1" });

    const abs = resolveSafeRedirect("openalex", "https://api.openalex.org/works", "https://api.openalex.org/works?page=2");
    expect(abs.ok).toBe(true);
  });

  it("rejects redirects to foreign hosts, plain HTTP, credentials, other prefixes or traversal", () => {
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "https://evil.example.com/steal").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "//evil.example.com/steal").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "http://pubchem.ncbi.nlm.nih.gov/rest/pug/x").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "https://u:p@pubchem.ncbi.nlm.nih.gov/rest/pug/x").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "/admin/secret").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "/rest/pug/../../admin").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "http://169.254.169.254/latest/meta-data").ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, null).ok).toBe(false);
    expect(resolveSafeRedirect("pubchem", PUBCHEM, "/rest/pug/a\\b").ok).toBe(false);
    expect(resolveSafeRedirect("unknown", PUBCHEM, "/rest/pug/x").ok).toBe(false);
  });

  it("refuses to relay an upstream redirect that leaves the provider (no second fetch)", async () => {
    stubEdgeCache();
    const fetchMock = vi.fn(async () => redirect("https://evil.example.com/exfil"));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const res = await proxy("/api/proxy/pubchem/compound/name/aspirin/JSON");
    expect(res.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].redirect).toBe("manual");
  });

  it("follows an in-scope redirect and returns the final upstream body", async () => {
    stubEdgeCache();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(redirect("/rest/pug/compound/cid/2244/JSON", 301))
      .mockResolvedValueOnce(new Response('{"cid":2244}', { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);

    const res = await proxy("/api/proxy/pubchem/compound/name/aspirin/JSON");
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('{"cid":2244}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1]![0]).toBe("https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/2244/JSON");
  });

  it("stops redirect loops after MAX_PROXY_REDIRECTS hops", async () => {
    stubEdgeCache();
    const fetchMock = vi.fn(async () => redirect("/rest/pug/loop"));
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const res = await proxy("/api/proxy/pubchem/loop");
    expect(res.status).toBe(502);
    expect(fetchMock).toHaveBeenCalledTimes(MAX_PROXY_REDIRECTS + 1);
  });
});
