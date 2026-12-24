import { createMcpHandler } from "@modelcontextprotocol/server";
import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppEnv } from "#lib/router";
import { MCP_PATH } from "#middleware";
import { mailScopes, type Caller } from "@nymveil/core";
import { createNymveilMcpServer } from "@nymveil/mcp";

import { createMcpBackend, type McpBackendDependencies } from "./backend";

/** The address to give MCP clients. It's the web app's, because that is where people sign in. */
export function mcpAddress(webOrigin: string): string {
  return new URL(MCP_PATH, webOrigin).href;
}

/** Tells clients without valid credentials where to send the user to sign in (RFC 9728). */
export function createMcpChallengeMiddleware(webOrigin: string) {
  const metadata = new URL(`/.well-known/oauth-protected-resource${MCP_PATH}`, webOrigin).href;
  const challenge = `Bearer resource_metadata="${metadata}", scope="${mailScopes.join(" ")}"`;

  return createMiddleware<AppEnv>(async (c, next) => {
    await next();
    if (c.res.status !== 401) return;
    const rejected = c.req.header("authorization") ? ', error="invalid_token"' : "";
    c.header("WWW-Authenticate", challenge + rejected);
  });
}

/**
 * Serves MCP over stateless streamable HTTP. Each request gets a fresh server bound
 * to the caller that `requireCaller` resolved, so nothing is shared between users.
 */
export function createMcpRoute(dependencies: McpBackendDependencies) {
  const handler = createMcpHandler(
    (context) => {
      const caller = context.authInfo?.extra?.caller as Caller | undefined;
      if (!caller) throw new Error("MCP request reached the server without a caller.");
      return createNymveilMcpServer(createMcpBackend(dependencies, caller));
    },
    { legacy: "stateless" },
  );

  return createMiddleware<AppEnv>((c) => {
    const { caller } = c.var;
    const clientId = caller.apiKeyId ?? caller.clientId;
    // Refusing cookies means no web page can drive MCP as the user.
    if (!clientId) {
      throw new ApiError("unauthenticated", 401, "MCP requires an API key or a connected app.");
    }
    return handler.fetch(c.req.raw, {
      authInfo: { token: "", clientId, scopes: [], extra: { caller } },
    });
  });
}
