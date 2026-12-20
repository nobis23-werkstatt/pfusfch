import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// The Durable Object base class only exists inside workerd; the entry module merely re-exports it.
vi.mock("cloudflare:workers", () => ({ DurableObject: class {} }));

const { default: worker } = await import("../src/index");
import type { OracleEdgeEnv } from "../src/evo-arena-do";

const ORIGIN = "https://oracle-2035-edge.demo.workers.dev";
const SECRET = "edge-test-secret";
const ctx = { waitUntil: () => undefined, passThroughOnException: () => undefined } as unknown as ExecutionContext;

let ipCounter = 0;
function freshIp(): string {
  ipCounter += 1;
  return `198.51.100.${ipCounter}`;
}

function makeEnv(secret: string | null = SECRET) {
  const stub = {
    getArenaState: vi.fn(async (arenaId: string) => ({ arenaId, totalRuns: 0 })),
    recordRun: vi.fn(async () => ({ ok: true, totalRuns: 1 })),
    configureAuto: vi.fn(async () => ({ ok: true, auto: { enabled: false } })),
  };
  const env = {
    ORACLE_EDGE_SECRET: secret ?? undefined,
    EVO_ARENA: { getByName: vi.fn(() => stub) },
    ASSETS: { fetch: vi.fn(async () => new Response("<html>app</html>", { status: 200 })) },
  } as unknown as OracleEdgeEnv;
  return { env, stub };
}

function call(
  path: string,
  init: RequestInit & { ip?: string } = {},
  env: OracleEdgeEnv = makeEnv().env
): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("CF-Connecting-IP", init.ip ?? freshIp());
  return worker.fetch(new Request(`${ORIGIN}${path}`, { ...init, headers }), env, ctx);
}

describe("oracle-edge entry: origin, method and auth guards", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("blocks foreign origins with 403 before any routing", async () => {
    const { env, stub } = makeEnv();
    const res = await call("/api/arena/state", { headers: { Origin: "https://evil.example.com", "X-Oracle-Token": SECRET } }, env);
    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(stub.getArenaState).not.toHaveBeenCalled();
  });

  it("answers CORS preflight for allowed origins with 204 and security headers", async () => {
    const res = await call("/api/arena/state", { method: "OPTIONS", headers: { Origin: "capacitor://localhost" } });
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("capacitor://localhost");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
  });

  it("rejects methods other than GET/POST with 405", async () => {
    expect((await call("/api/arena/state", { method: "PUT" })).status).toBe(405);
    expect((await call("/api/arena/state", { method: "DELETE" })).status).toBe(405);
  });

  it("serves /api/health without auth, GET only, without leaking the secret", async () => {
    const res = await call("/api/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body.authRequired).toBe(true);
    expect(body.secretConfigured).toBe(true);
    expect(JSON.stringify(body)).not.toContain(SECRET);
    expect((await call("/api/health", { method: "POST" })).status).toBe(405);
  });

  it("requires a valid token for proxy and arena routes (401, no upstream or DO access)", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { env, stub } = makeEnv();

    expect((await call("/api/proxy/pubchem/compound/name/aspirin/JSON", {}, env)).status).toBe(401);
    expect((await call("/api/arena/state", { headers: { "X-Oracle-Token": "wrong" } }, env)).status).toBe(401);
    expect((await call("/api/arena/state", { headers: { Authorization: "Basic abc" } }, env)).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(env.EVO_ARENA.getByName).not.toHaveBeenCalled();
    expect(stub.getArenaState).not.toHaveBeenCalled();
  });

  it("fails closed when no secret is configured, even if a token is presented", async () => {
    const { env } = makeEnv(null);
    const res = await call("/api/arena/state", { headers: { "X-Oracle-Token": "anything" } }, env);
    expect(res.status).toBe(401);
    expect(((await (await call("/api/health", {}, env)).json()) as { secretConfigured: boolean }).secretConfigured).toBe(false);
  });

  it("throttles repeated failed authentication per client with 429 and Retry-After", async () => {
    const ip = freshIp();
    const statuses: number[] = [];
    for (let i = 0; i < 9; i++) {
      statuses.push((await call("/api/arena/state", { ip, headers: { "X-Oracle-Token": "wrong" } })).status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 401)).toBe(true);
    const blocked = await call("/api/arena/state", { ip, headers: { "X-Oracle-Token": "wrong" } });
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("accepts X-Oracle-Token and Bearer tokens and sanitizes the arena id", async () => {
    const { env, stub } = makeEnv();
    const ok = await call("/api/arena/state?arena=../../etc", { headers: { "X-Oracle-Token": SECRET } }, env);
    expect(ok.status).toBe(200);
    expect(env.EVO_ARENA.getByName).toHaveBeenCalledWith("arena:public-sandbox");
    const bearer = await call("/api/arena/state", { headers: { Authorization: `Bearer ${SECRET}`, "X-Oracle-Workspace": "ws_alpha-01" } }, env);
    expect(bearer.status).toBe(200);
    expect(stub.getArenaState).toHaveBeenLastCalledWith("ws_alpha-01");
  });

  it("rejects non-JSON and oversized arena writes (415, 413) before reaching the Durable Object", async () => {
    const { env, stub } = makeEnv();
    const auth = { "X-Oracle-Token": SECRET };
    const wrongType = await call("/api/arena/record", { method: "POST", headers: { ...auth, "Content-Type": "text/plain" }, body: "{}" }, env);
    expect(wrongType.status).toBe(415);

    const huge = await call(
      "/api/arena/record",
      { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify({ pad: "x".repeat(20_000) }) },
      env
    );
    expect(huge.status).toBe(413);

    const broken = await call("/api/arena/record", { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: "{not json" }, env);
    expect(broken.status).toBe(400);
    expect(stub.recordRun).not.toHaveBeenCalled();
  });

  it("only allows GET on the science proxy and 404s unknown API routes", async () => {
    const auth = { "X-Oracle-Token": SECRET };
    const post = await call("/api/proxy/pubchem/x", { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: "{}" });
    expect(post.status).toBe(405);
    expect((await call("/api/does-not-exist")).status).toBe(404);
  });

  it("hands non-API paths to static assets", async () => {
    const { env } = makeEnv();
    const res = await call("/index.html", {}, env);
    expect(res.status).toBe(200);
    expect(env.ASSETS.fetch).toHaveBeenCalledTimes(1);
  });
});
