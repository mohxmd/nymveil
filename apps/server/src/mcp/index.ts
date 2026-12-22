import { createMcpHandler } from "@modelcontextprotocol/server";
import { createMiddleware } from "hono/factory";

import { ApiError } from "#lib/errors";
import type { AppEnv } from "#lib/router";
import type { Caller } from "@nymveil/core";
import { createNymveilMcpServer } from "@nymveil/mcp";

import { createMcpBackend, type McpBackendDependencies } from "./backend";

export const MCP_PATH = "/mcp";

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
    // Agents use API keys. Refusing cookies means no web page can drive MCP as the user.
    if (!caller.apiKeyId) {
      throw new ApiError("unauthenticated", 401, "MCP requires an API key.");
    }
    return handler.fetch(c.req.raw, {
      authInfo: { token: "", clientId: caller.apiKeyId, scopes: [], extra: { caller } },
    });
  });
}
