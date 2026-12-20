import { afterEach, describe, expect, it, vi } from "vitest";
import { canonicalCacheQuery, handleProxyRequest } from "../src/api-routes";
import { SlidingWindowLimiter } from "../src/security";

function mapBackedCache() {
  const store = new Map<string, Response>();
  return {
    store,
    match: vi.fn(async (req: Request) => store.get(req.url)?.clone()),
    put: vi.fn(async (req: Request, res: Response) => {
      store.set(req.url, new Response(await res.arrayBuffer(), { status: res.status, headers: res.headers }));
    }),
  };
}

async function proxy(path: string, pending: Promise<unknown>[]): Promise<Response> {
  const url = new URL(`https://oracle-2035-edge.demo.workers.dev${path}`);
  const ctx = { waitUntil: (p: Promise<unknown>) => pending.push(p), passThroughOnException: () => undefined } as unknown as ExecutionContext;
  return handleProxyRequest(new Request(url), url, ctx, "iphash", {}, new SlidingWindowLimiter(64));
}

describe("oracle-edge proxy cache key", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sorts parameters by name, keeps repeated names in order, and drops an empty query", () => {
    expect(canonicalCacheQuery("?b=2&a=1")).toBe("?a=1&b=2");
    expect(canonicalCacheQuery("?tag=y&a=1&tag=x")).toBe("?a=1&tag=y&tag=x");
    expect(canonicalCacheQuery("?q=a%20b")).toBe(canonicalCacheQuery("?q=a+b"));
    expect(canonicalCacheQuery("?q=%2B")).not.toBe(canonicalCacheQuery("?q=+"));
    expect(canonicalCacheQuery("")).toBe("");
    expect(canonicalCacheQuery("?")).toBe("");
  });

  it("serves reordered queries from one cache entry while upstream keeps the caller's order", async () => {
    const cache = mapBackedCache();
    vi.stubGlobal("caches", { default: cache });
    const fetchMock = vi.fn(async () => new Response('{"hits":1}', { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const pending: Promise<unknown>[] = [];

    const first = await proxy("/api/proxy/openalex/works?search=crispr&per-page=5", pending);
    expect(first.headers.get("X-Oracle-Cache")).toBe("MISS");
    expect(await first.text()).toBe('{"hits":1}');
    await Promise.all(pending);

    const second = await proxy("/api/proxy/openalex/works?per-page=5&search=crispr", pending);
    expect(second.headers.get("X-Oracle-Cache")).toBe("HIT");
    expect(await second.text()).toBe('{"hits":1}');

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toBe("https://api.openalex.org/works?search=crispr&per-page=5");
    expect(cache.store.size).toBe(1);
  });

  it("keeps different queries and providers apart", async () => {
    const cache = mapBackedCache();
    vi.stubGlobal("caches", { default: cache });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 200 })));
    const pending: Promise<unknown>[] = [];
    await (await proxy("/api/proxy/openalex/works?search=a", pending)).text();
    await (await proxy("/api/proxy/openalex/works?search=b", pending)).text();
    await (await proxy("/api/proxy/europepmc/works?search=a", pending)).text();
    await Promise.all(pending);
    expect(cache.store.size).toBe(3);
  });
});
