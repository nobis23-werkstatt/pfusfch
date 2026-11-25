import { handleArenaRequest, handleProxyRequest, jsonResponse } from "./api-routes";
import type { OracleEdgeEnv } from "./evo-arena-do";
import {
  BASE_SECURITY_HEADERS,
  extractPresentedToken,
  hashClientIp,
  PayloadTooLargeError,
  PROVIDERS,
  resolveAllowedOrigin,
  SlidingWindowLimiter,
  verifyWriteToken,
} from "./security";

export {
  EvoArenaDO,
  type ArenaAutoState,
  type ArenaStateSnapshot,
  type ArenaWriteResult,
  type OracleEdgeEnv,
} from "./evo-arena-do";

// Zero-cost isolate-level limiter: stops brute-force & L7 floods BEFORE touching Durable Objects
const edgeLimiter = new SlidingWindowLimiter(2048);

export default {
  async fetch(request: Request, env: OracleEdgeEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const originCheck = resolveAllowedOrigin(request.headers.get("Origin"), url.origin);

    if (!originCheck.allowed) {
      console.error(
        JSON.stringify({
          event: "security.blocked_origin",
          method: request.method,
          path: url.pathname,
          origin: request.headers.get("Origin"),
        })
      );
      return jsonResponse({ error: "Origin not permitted." }, 403);
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: { ...BASE_SECURITY_HEADERS, ...originCheck.corsHeaders },
      });
    }

    if (request.method !== "GET" && request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405, originCheck.corsHeaders);
    }

    const clientIp = request.headers.get("CF-Connecting-IP") ?? "local";
    const daySalt = new Date().toISOString().slice(0, 10);
    const ipHash = await hashClientIp(clientIp, daySalt);

    try {
      if (url.pathname === "/api/health") {
        if (request.method !== "GET") {
          return jsonResponse({ error: "Method not allowed." }, 405, originCheck.corsHeaders);
        }
        const configuredSecret = env.ORACLE_EDGE_SECRET ?? env.ORACLE_WRITE_TOKEN;
        return jsonResponse(
          {
            service: "oracle-2035-edge",
            version: "0.2.0",
            status: "ok",
            hardened: true,
            authRequired: true,
            secretConfigured: Boolean(configuredSecret),
            providers: Object.keys(PROVIDERS),
          },
          200,
          { ...originCheck.corsHeaders, "Cache-Control": "no-store" }
        );
      }

      const isProtectedApi =
        url.pathname.startsWith("/api/proxy/") || url.pathname.startsWith("/api/arena/");

      if (isProtectedApi) {
        // Fail-closed token authentication BEFORE touching any Durable Object or upstream API
        const expectedSecret = env.ORACLE_EDGE_SECRET ?? env.ORACLE_WRITE_TOKEN;
        const presented = extractPresentedToken(request);
        const authed = Boolean(expectedSecret) && (await verifyWriteToken(presented, expectedSecret));

        if (!authed) {
          const failRate = edgeLimiter.check(`auth-fail:${ipHash}`, 8, 60_000);
          if (!failRate.allowed) {
            return jsonResponse({ error: "Too many failed authentication attempts." }, 429, {
              ...originCheck.corsHeaders,
              "Retry-After": String(failRate.retryAfterSec),
              "Cache-Control": "no-store",
            });
          }
          return jsonResponse(
            { error: "Unauthorized: valid X-Oracle-Token or Bearer token required." },
            401,
            { ...originCheck.corsHeaders, "Cache-Control": "no-store" }
          );
        }
      }

      if (url.pathname.startsWith("/api/proxy/")) {
        return await handleProxyRequest(
          request,
          url,
          ctx,
          ipHash,
          originCheck.corsHeaders,
          edgeLimiter
        );
      }

      if (url.pathname.startsWith("/api/arena/")) {
        return await handleArenaRequest(
          request,
          url,
          env,
          ipHash,
          originCheck.corsHeaders,
          edgeLimiter
        );
      }

      if (url.pathname.startsWith("/api/")) {
        return jsonResponse({ error: "Unknown API route" }, 404, originCheck.corsHeaders);
      }

      return env.ASSETS.fetch(request);
    } catch (err) {
      if (err instanceof PayloadTooLargeError) {
        return jsonResponse({ error: err.message }, 413, originCheck.corsHeaders);
      }
      if (err instanceof SyntaxError || err instanceof TypeError) {
        return jsonResponse({ error: err.message }, 400, originCheck.corsHeaders);
      }
      console.error(
        JSON.stringify({
          event: "worker.unhandled_error",
          method: request.method,
          path: url.pathname,
          error: err instanceof Error ? err.message : String(err),
        })
      );
      return jsonResponse({ error: "Upstream or internal edge error." }, 502, originCheck.corsHeaders);
    }
  },
} satisfies ExportedHandler<OracleEdgeEnv>;
