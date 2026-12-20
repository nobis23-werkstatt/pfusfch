import type { OracleEdgeEnv } from "./evo-arena-do";
import {
  BASE_SECURITY_HEADERS,
  buildSafeProxyUrl,
  createByteLimitedStream,
  isAcceptableContentLength,
  isRedirectStatus,
  MAX_ARENA_BODY_BYTES,
  MAX_PROXY_REDIRECTS,
  MAX_PROXY_RESPONSE_BYTES,
  readBoundedJson,
  resolveSafeRedirect,
  sanitizeArenaId,
  sanitizeArenaRecordPayload,
  type SlidingWindowLimiter,
} from "./security";

export function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {}
): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...BASE_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

/**
 * Cache-key form of a query string: parameters sorted by name (stable for repeated names), so
 * `?a=1&b=2` and `?b=2&a=1` share one edge-cache entry. The upstream request keeps the original order.
 */
export function canonicalCacheQuery(search: string): string {
  const params = new URLSearchParams(search);
  params.sort();
  const serialized = params.toString();
  return serialized ? `?${serialized}` : "";
}

/** Serves allowlisted read-only science proxy endpoints with edge cache & 2 MiB byte cap. */
export async function handleProxyRequest(
  request: Request,
  url: URL,
  ctx: ExecutionContext,
  ipHash: string,
  corsHeaders: Record<string, string>,
  edgeLimiter: SlidingWindowLimiter
): Promise<Response> {
  if (request.method !== "GET") {
    return jsonResponse({ error: "Only read-only GET proxy requests allowed." }, 405, corsHeaders);
  }

  const proxyRate = edgeLimiter.check(`proxy:${ipHash}`, 45, 60_000);
  if (!proxyRate.allowed) {
    return jsonResponse({ error: "Rate limit exceeded for science proxy." }, 429, {
      ...corsHeaders,
      "Retry-After": String(proxyRate.retryAfterSec),
      "X-RateLimit-Remaining": "0",
    });
  }

  const rest = url.pathname.slice("/api/proxy/".length);
  const slashIdx = rest.indexOf("/");
  const providerKey = slashIdx >= 0 ? rest.slice(0, slashIdx) : rest;
  const subPath = slashIdx >= 0 ? rest.slice(slashIdx) : "";

  const built = buildSafeProxyUrl(providerKey, subPath, url.search);
  if (!built.ok) {
    return jsonResponse({ error: built.error }, built.status, corsHeaders);
  }

  const cache = (caches as unknown as { default: Cache }).default;
  const cacheKey = new Request(
    `${url.origin}/__edge_cache/${providerKey}${subPath}${canonicalCacheQuery(url.search)}`,
    { method: "GET" }
  );
  const cached = await cache.match(cacheKey);
  if (cached) {
    const hitHeaders = new Headers(cached.headers);
    for (const [k, v] of Object.entries({ ...BASE_SECURITY_HEADERS, ...corsHeaders })) {
      hitHeaders.set(k, v);
    }
    hitHeaders.set("X-Oracle-Cache", "HIT");
    hitHeaders.set("X-RateLimit-Remaining", String(proxyRate.remaining));
    return new Response(cached.body, { status: cached.status, headers: hitHeaders });
  }

  // Redirects are followed manually so every hop is re-checked against the provider allowlist;
  // one shared 8 s deadline covers the whole redirect chain.
  const deadline = AbortSignal.timeout(8_000);
  let upstreamUrl = built.url;
  let upstream: Response;
  for (let hop = 0; ; hop++) {
    upstream = await fetch(upstreamUrl, {
      method: "GET",
      redirect: "manual",
      signal: deadline,
      headers: {
        "User-Agent": "oracle-2035-edge/0.2 (hardened read-only research proxy)",
        Accept: "application/json, text/plain, application/xml, */*;q=0.5",
      },
    });
    if (!isRedirectStatus(upstream.status)) break;

    const next =
      hop < MAX_PROXY_REDIRECTS
        ? resolveSafeRedirect(providerKey, upstreamUrl, upstream.headers.get("Location"))
        : ({ ok: false, status: 502, error: "Too many upstream redirects." } as const);
    await upstream.body?.cancel();
    if (!next.ok) {
      console.error(
        JSON.stringify({
          event: "proxy.redirect_rejected",
          provider: providerKey,
          hop,
          reason: next.error,
        })
      );
      return jsonResponse({ error: next.error }, next.status, corsHeaders);
    }
    upstreamUrl = next.url;
  }

  const upstreamLen = upstream.headers.get("Content-Length");
  if (!isAcceptableContentLength(upstreamLen, MAX_PROXY_RESPONSE_BYTES)) {
    await upstream.body?.cancel();
    return jsonResponse(
      { error: "Upstream response exceeds 2 MiB proxy safety limit or has an invalid Content-Length." },
      502,
      corsHeaders
    );
  }

  const safeHeaders = new Headers();
  const contentType = upstream.headers.get("Content-Type");
  if (contentType) safeHeaders.set("Content-Type", contentType);
  for (const [k, v] of Object.entries({ ...BASE_SECURITY_HEADERS, ...corsHeaders })) {
    safeHeaders.set(k, v);
  }
  safeHeaders.set("Cache-Control", `public, max-age=${built.cacheTtlSeconds}`);
  safeHeaders.set("X-Oracle-Cache", "MISS");
  safeHeaders.set("X-RateLimit-Remaining", String(proxyRate.remaining));

  const limitedBody = upstream.body ? createByteLimitedStream(upstream.body) : null;
  if (upstream.status === 200 && limitedBody) {
    const [clientBranch, cacheBranch] = limitedBody.tee();
    const toCache = new Response(cacheBranch, {
      status: 200,
      headers: {
        "Content-Type": contentType ?? "application/octet-stream",
        "Cache-Control": `public, max-age=${built.cacheTtlSeconds}`,
      },
    });
    ctx.waitUntil(
      cache.put(cacheKey, toCache).catch((err: unknown) => {
        console.error(
          JSON.stringify({
            event: "proxy.cache_put_failed",
            provider: providerKey,
            error: err instanceof Error ? err.message : String(err),
          })
        );
      })
    );
    return new Response(clientBranch, { status: upstream.status, headers: safeHeaders });
  }

  return new Response(limitedBody, { status: upstream.status, headers: safeHeaders });
}

/** Handles authenticated EvoArena Durable Object reads, run recording, and auto toggles. */
export async function handleArenaRequest(
  request: Request,
  url: URL,
  env: OracleEdgeEnv,
  ipHash: string,
  corsHeaders: Record<string, string>,
  edgeLimiter: SlidingWindowLimiter
): Promise<Response> {
  const isMutation = request.method === "POST";
  const arenaEdgeRate = edgeLimiter.check(
    isMutation ? `arena-write:${ipHash}` : `arena-read:${ipHash}`,
    isMutation ? 15 : 30,
    60_000
  );
  if (!arenaEdgeRate.allowed) {
    return jsonResponse({ error: "Rate limit exceeded for EvoArena." }, 429, {
      ...corsHeaders,
      "Retry-After": String(arenaEdgeRate.retryAfterSec),
      "Cache-Control": "no-store",
    });
  }

  if (isMutation) {
    const contentType = request.headers.get("Content-Type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return jsonResponse({ error: "Content-Type must be application/json." }, 415, corsHeaders);
    }
  }

  const arenaId = sanitizeArenaId(
    request.headers.get("X-Oracle-Workspace") ?? url.searchParams.get("arena") ?? "global-genesis-arena"
  );
  const stub = env.EVO_ARENA.getByName(`arena:${arenaId}`);

  if (request.method === "GET" && url.pathname === "/api/arena/state") {
    const state = await stub.getArenaState(arenaId);
    return jsonResponse(state, 200, {
      ...corsHeaders,
      "Cache-Control": "no-store",
      "X-RateLimit-Remaining": String(arenaEdgeRate.remaining),
    });
  }

  if (request.method === "POST" && url.pathname === "/api/arena/record") {
    const rawBody = await readBoundedJson<unknown>(request, MAX_ARENA_BODY_BYTES);
    const sanitized = sanitizeArenaRecordPayload(rawBody);
    const result = await stub.recordRun(sanitized, ipHash);
    if (result.rateLimited) {
      return jsonResponse({ error: "Durable Object write rate limit exceeded." }, 429, {
        ...corsHeaders,
        "Retry-After": String(result.retryAfterSec ?? 60),
        "Cache-Control": "no-store",
      });
    }
    return jsonResponse({ ok: true, arenaId, totalRuns: result.totalRuns }, 200, {
      ...corsHeaders,
      "Cache-Control": "no-store",
    });
  }

  if (request.method === "POST" && url.pathname === "/api/arena/auto") {
    const rawBody = await readBoundedJson<{ enabled?: unknown; godMode?: unknown }>(
      request,
      MAX_ARENA_BODY_BYTES
    );
    const result = await stub.configureAuto(
      Boolean(rawBody?.enabled),
      Boolean(rawBody?.godMode),
      ipHash
    );
    if (result.rateLimited) {
      return jsonResponse({ error: "Durable Object auto-toggle rate limit exceeded." }, 429, {
        ...corsHeaders,
        "Retry-After": String(result.retryAfterSec ?? 60),
        "Cache-Control": "no-store",
      });
    }
    return jsonResponse({ ok: true, arenaId, auto: result.auto }, 200, {
      ...corsHeaders,
      "Cache-Control": "no-store",
    });
  }

  return jsonResponse({ error: "Not found" }, 404, corsHeaders);
}
