import { cimd } from "@better-auth/cimd";
import { mcp, requireMcpAuth } from "@better-auth/mcp";
import type { ClientMetadataResourceFetch } from "@better-auth/oauth-provider";
import type { BetterAuthPlugin } from "better-auth";
import { jwt } from "better-auth/plugins";

import { mailScopes } from "@nymveil/core";

import type { Auth } from "./index";

export interface McpConfig {
  /** Public address of the MCP server, on the web app's origin. Tokens work only there. */
  resource: string;
  /** Downloads the file an app describes itself with. Must refuse private addresses and redirects. */
  fetchClientMetadata: ClientMetadataResourceFetch;
}

/**
 * Lets apps connect to the MCP server over OAuth. An app introduces itself with a metadata file
 * on its own domain, which proves who it is, or by registering, which proves nothing. Many apps
 * can still only register.
 */
export function createMcpPlugins({ resource, fetchClientMetadata }: McpConfig): BetterAuthPlugin[] {
  return [
    jwt({ disableSettingJwtHeader: true }),
    mcp({
      resource,
      loginPage: "/login",
      consentPage: "/connect",
      scopes: [...mailScopes, "offline_access"],
      grantTypes: ["authorization_code", "refresh_token"],
      allowDynamicClientRegistration: true,
      allowUnauthenticatedClientRegistration: true,
      // Desktop apps often leave out that they are one, and are then refused their callback.
      clientRegistrationDefaultApplicationType: "infer",
    }),
    cimd({ fetchClientMetadataResource: fetchClientMetadata, metadataProfile: "mcp-2026-07-28" }),
  ];
}

/** Plugin endpoints nothing uses. Disconnecting an app is the server's own job. */
export const unusedMcpPaths = [
  "/token",
  "/oauth2/client/rotate-keys",
  "/oauth2/client/rotate-secret",
  "/oauth2/continue",
  "/oauth2/create-client",
  "/oauth2/delete-client",
  "/oauth2/delete-consent",
  "/oauth2/end-session",
  "/oauth2/end-session/confirm",
  "/oauth2/get-client",
  "/oauth2/get-clients",
  "/oauth2/get-consent",
  "/oauth2/get-consents",
  "/oauth2/introspect",
  "/oauth2/public-client-prelogin",
  "/oauth2/update-client",
  "/oauth2/update-consent",
  "/oauth2/userinfo",
];

export interface McpAccessToken {
  clientId: string;
  userId: string;
  scopes: string[];
  issuedAt: Date;
}

/** Reads the access token of a request to the MCP server, or `null` when it isn't valid there. */
export function createMcpTokenReader(auth: Auth, resource: string) {
  return async (headers: Headers, method: string): Promise<McpAccessToken | null> => {
    let token: McpAccessToken | null = null;
    const verify = requireMcpAuth(
      auth,
      (_request, claims) => {
        const { azp, sub, scope, iat } = claims;
        if (typeof azp === "string" && sub && iat !== undefined) {
          token = {
            clientId: azp,
            userId: sub,
            scopes: typeof scope === "string" ? scope.split(" ") : [],
            issuedAt: new Date(iat * 1000),
          };
        }
        return new Response();
      },
      { resource },
    );
    // The web app proxies the request, so it arrives with another address than the app used.
    await verify(new Request(resource, { method, headers }));
    return token;
  };
}
