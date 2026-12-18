import { createMiddleware } from "hono/factory";

import { ApiError } from "../lib/errors";
import type { AppContext, AppEnv, AuthInstance } from "../lib/router";
import { getRequestSession, isAuthPath } from "./auth";

/** Structural subset of Cloudflare's Rate Limiting binding, so tests can supply fakes. */
export interface RateLimiter {
  limit(input: { key: string }): Promise<{ success: boolean }>;
}

async function enforceRateLimit(c: AppContext, limiter: RateLimiter, key: string): Promise<void> {
  let allowed: boolean;

  try {
    ({ success: allowed } = await limiter.limit({ key }));
  } catch (error) {
    // Fail closed: an unavailable limiter must not silently disable abuse protection.
    c.get("log")?.error(error instanceof Error ? error : new Error("Rate limiter unavailable."));
    throw new ApiError(
      "service_unavailable",
      503,
      "Request protection is temporarily unavailable.",
    );
  }

  if (!allowed) {
    throw new ApiError("rate_limited", 429, "Too many requests. Please try again later.");
  }
}

/** Limits by user when a session exists, otherwise by client IP. Auth routes are always IP-keyed. */
export function createApiRateLimitMiddleware(auth: AuthInstance, limiter: RateLimiter) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.method === "OPTIONS") {
      return next();
    }

    const session = isAuthPath(c.req.path) ? null : await getRequestSession(c, auth);
    // Cloudflare sets cf-connecting-ip itself; unlike x-forwarded-for, clients cannot spoof it.
    const clientIp = c.req.header("cf-connecting-ip") ?? "unknown";
    const key = session ? `api:user:${session.user.id}` : `api:ip:${clientIp}`;

    await enforceRateLimit(c, limiter, key);
    await next();
  });
}

/** Per-user limit for a specific expensive action; must run after `requireSession`. */
export function createUserRateLimitMiddleware(limiter: RateLimiter, scope: string) {
  return createMiddleware<AppEnv>(async (c, next) => {
    await enforceRateLimit(c, limiter, `${scope}:user:${c.var.user.id}`);
    await next();
  });
}
