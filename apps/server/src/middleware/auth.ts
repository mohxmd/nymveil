import { identifyUser } from "evlog/better-auth";
import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppContext, AppEnv, AuthInstance, AuthUser } from "#lib/router";
import { API_KEY_PREFIX } from "#modules/api-key/service";
import { sessionCaller, type Caller } from "@nymveil/core";

export const AUTH_BASE_PATH = "/api/auth";
export const MCP_PATH = "/mcp";

export function isAuthPath(path: string): boolean {
  return path === AUTH_BASE_PATH || path.startsWith(`${AUTH_BASE_PATH}/`);
}

export interface RequestCaller {
  user: AuthUser;
  caller: Caller;
}

export interface ApiKeyAuthenticator {
  authenticate(key: string): Promise<RequestCaller | null>;
}

export interface ConnectedAppAuthenticator {
  authenticate(headers: Headers, method: string): Promise<RequestCaller | null>;
}

export type CallerResolver = (c: AppContext) => Promise<RequestCaller | null>;

/**
 * Resolves who is calling at most once per request: an API key from
 * `Authorization: Bearer`, otherwise the session cookie. A request that presents a key
 * never falls back to the cookie, so a bad key is always a 401. Connected apps' OAuth
 * tokens are read only on the MCP path, so they are worth nothing anywhere else.
 */
export function createCallerResolver(
  auth: AuthInstance,
  apiKeys?: ApiKeyAuthenticator,
  connectedApps?: ConnectedAppAuthenticator,
): CallerResolver {
  async function resolve(c: AppContext): Promise<RequestCaller | null> {
    const authorization = c.req.header("authorization");
    if (
      c.req.path === MCP_PATH &&
      authorization &&
      !authorization.startsWith(`Bearer ${API_KEY_PREFIX}`)
    ) {
      const result = (await connectedApps?.authenticate(c.req.raw.headers, c.req.method)) ?? null;
      if (result)
        c.get("log")?.set({ auth: { method: "oauth", clientId: result.caller.clientId } });
      return result;
    }
    if (authorization?.startsWith("Bearer ")) {
      const result = (await apiKeys?.authenticate(authorization.slice(7).trim())) ?? null;
      if (result)
        c.get("log")?.set({ auth: { method: "api_key", apiKeyId: result.caller.apiKeyId } });
      return result;
    }

    const session = await auth.api.getSession({ headers: c.req.raw.headers });
    if (!session) return null;
    identifyUser(c.get("log"), session, { maskEmail: true });
    return { user: session.user, caller: sessionCaller(session.user.id) };
  }

  return (c) => {
    const cached = c.get("callerLookup");
    if (cached) return cached;
    const lookup = resolve(c);
    c.set("callerLookup", lookup);
    return lookup;
  };
}

// API keys never manage what has access to the account, so a leaked key cannot mint more.
const ACCESS_MANAGEMENT =
  /^\/api\/(api-keys|connected-apps|operator|setup|domains\/[^/]+\/(forwarding-key|cloudflare))(\/|$)/;

/** What an `own`-scoped key may reach: its identities, their mail, and what it needs to create one. */
const OWN_SCOPE_ROUTES: readonly (readonly [method: string | null, path: RegExp])[] = [
  ["GET", /^\/api\/me(\/usage)?\/?$/],
  ["GET", /^\/api\/domains\/?$/],
  [null, /^\/api\/identities(\/[^/]+(\/torch)?)?\/?$/],
  [null, /^\/api\/messages(\/[^/]+)?\/?$/],
  ["GET", /^\/api\/messages\/[^/]+\/attachments\/\d+\/?$/],
  [null, /^\/mcp\/?$/],
];

export function isAllowedForApiKey(method: string, path: string, ownIdentitiesOnly: boolean) {
  if (ACCESS_MANAGEMENT.test(path)) return false;
  if (!ownIdentitiesOnly) return true;
  return OWN_SCOPE_ROUTES.some(
    ([allowedMethod, pattern]) =>
      (allowedMethod === null || allowedMethod === method) && pattern.test(path),
  );
}

export function requireCaller(resolveCaller: CallerResolver) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const result = await resolveCaller(c);

    if (!result) {
      throw new ApiError("unauthenticated", 401, "Authentication is required.");
    }
    if (
      result.caller.apiKeyId &&
      !isAllowedForApiKey(c.req.method, c.req.path, result.caller.ownIdentitiesOnly)
    ) {
      throw new ApiError("forbidden", 403, "This API key cannot use this endpoint.");
    }

    c.set("user", result.user);
    c.set("caller", result.caller);
    await next();
  });
}
