import { identifyUser } from "evlog/better-auth";
import { createMiddleware } from "hono/factory";

import { ApiError } from "../lib/errors";
import type { AppContext, AppEnv, AuthInstance, AuthSession } from "../lib/router";

export const AUTH_BASE_PATH = "/api/auth";

export function isAuthPath(path: string): boolean {
  return path === AUTH_BASE_PATH || path.startsWith(`${AUTH_BASE_PATH}/`);
}

/**
 * Resolves the caller's session at most once per request and tags the request
 * log with the (email-masked) user. Later callers reuse the same promise.
 */
export function getRequestSession(c: AppContext, auth: AuthInstance): Promise<AuthSession | null> {
  const cached = c.get("sessionLookup");
  if (cached) return cached;

  const lookup = auth.api.getSession({ headers: c.req.raw.headers }).then((session) => {
    if (session) {
      identifyUser(c.get("log"), session, { maskEmail: true });
    }
    return session;
  });

  c.set("sessionLookup", lookup);
  return lookup;
}

export function requireSession(auth: AuthInstance) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const session = await getRequestSession(c, auth);

    if (!session) {
      throw new ApiError("unauthenticated", 401, "Authentication is required.");
    }

    c.set("session", session);
    c.set("user", session.user);
    await next();
  });
}
