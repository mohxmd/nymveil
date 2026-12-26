import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppContext, AppEnv } from "#lib/router";

import { AUTH_BASE_PATH, isAuthPath, type CallerResolver } from "./auth";

/** Structural subset of Cloudflare's Rate Limiting binding, so tests can supply fakes. */
export interface RateLimiter {
  limit(input: { key: string }): Promise<{ success: boolean }>;
}

/**
 * Better Auth endpoints that take a password, send email, or let anyone register an app:
 * targets for guessing and spam.
 */
const strictPaths = new Set(
  [
    "/sign-in/email",
    "/sign-up/email",
    "/change-password",
    "/delete-user",
    "/verify-password",
    "/request-password-reset",
    "/reset-password",
    "/send-verification-email",
    "/oauth2/register",
  ].map((path) => `${AUTH_BASE_PATH}${path}`),
);

// Cloudflare sets cf-connecting-ip itself; unlike x-forwarded-for, clients cannot spoof it.
function clientIp(c: AppContext): string {
  return c.req.header("cf-connecting-ip") ?? "unknown";
}

export async function enforceRateLimit(
  c: AppContext,
  limiter: RateLimiter,
  key: string,
): Promise<void> {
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
export function createApiRateLimitMiddleware(resolveCaller: CallerResolver, limiter: RateLimiter) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.method === "OPTIONS") {
      return next();
    }

    // API keys share their owner's budget, so extra keys buy no extra requests.
    const caller = isAuthPath(c.req.path) ? null : await resolveCaller(c);
    const key = caller ? `api:user:${caller.user.id}` : `api:ip:${clientIp(c)}`;

    await enforceRateLimit(c, limiter, key);
    await next();
  });
}

/** Per-user limit for a specific expensive action; must run after `requireCaller`. */
export function createUserRateLimitMiddleware(limiter: RateLimiter, scope: string) {
  return createMiddleware<AppEnv>(async (c, next) => {
    await enforceRateLimit(c, limiter, `${scope}:user:${c.var.user.id}`);
    await next();
  });
}

/** Stricter per-IP limit for the endpoints above, on top of the general API limit. */
export function createAuthRateLimitMiddleware(limiter: RateLimiter) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (c.req.method === "POST" && strictPaths.has(c.req.path)) {
      await enforceRateLimit(c, limiter, `auth:ip:${clientIp(c)}`);
    }
    await next();
  });
}
