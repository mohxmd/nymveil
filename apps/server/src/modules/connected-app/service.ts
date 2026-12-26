import { and, desc, eq } from "drizzle-orm";

import { shouldUpdateLastUsed } from "#lib/last-used";
import type { AuthUser } from "#lib/router";
import type { McpAccessToken } from "@nymveil/auth/mcp";
import {
  hasFullMailAccess,
  normalizeRequiredId,
  NymveilError,
  type ApiKeyScope,
  type Caller,
} from "@nymveil/core";
import {
  oauthAccessToken,
  oauthClient,
  oauthConsent,
  oauthRefreshToken,
  user,
  type Database,
} from "@nymveil/db";

export interface ConnectedAppServiceOptions {
  /** Verifies the OAuth access token of a request to the MCP server. */
  readToken: (headers: Headers, method: string) => Promise<McpAccessToken | null>;
  now?: () => Date;
}

export interface ConnectedApp {
  id: string;
  /** What the app calls itself. */
  name: string | null;
  /** The domain that vouches for the app, or `null` when nothing does. */
  verifiedHost: string | null;
  scope: ApiKeyScope;
  lastUsedAt: Date | null;
  connectedAt: Date | null;
}

const appNotFound = () => new NymveilError("not_found", "The requested app was not found.");

// Better Auth stores lists as JSON text.
const parseScopes = (scopes: string) => JSON.parse(scopes) as string[];

export function createConnectedAppService(
  db: Database,
  { readToken, now = () => new Date() }: ConnectedAppServiceOptions,
) {
  return {
    async list(userId: string): Promise<ConnectedApp[]> {
      const rows = await db
        .select({ consent: oauthConsent, client: oauthClient })
        .from(oauthConsent)
        .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
        .where(eq(oauthConsent.userId, normalizeRequiredId(userId, "userId")))
        .orderBy(desc(oauthConsent.createdAt), desc(oauthConsent.id));

      return rows.map(({ consent, client }) => ({
        id: consent.id,
        name: client.name,
        // These apps are identified by the address of the file that describes them.
        verifiedHost: client.clientDiscoveryId ? new URL(client.clientId).hostname : null,
        scope: hasFullMailAccess(parseScopes(consent.scopes)) ? "all" : "own",
        lastUsedAt: consent.lastUsedAt,
        connectedAt: consent.createdAt,
      }));
    },

    async disconnect(userId: string, appId: string): Promise<void> {
      const ownerId = normalizeRequiredId(userId, "userId");
      const [consent] = await db
        .select({ clientId: oauthConsent.clientId })
        .from(oauthConsent)
        .where(
          and(
            eq(oauthConsent.id, normalizeRequiredId(appId, "appId")),
            eq(oauthConsent.userId, ownerId),
          ),
        );
      if (!consent) throw appNotFound();

      // The consent goes last: if a step fails, the app is still listed and can be tried again.
      for (const table of [oauthAccessToken, oauthRefreshToken, oauthConsent]) {
        await db
          .delete(table)
          .where(and(eq(table.clientId, consent.clientId), eq(table.userId, ownerId)));
      }
    },

    /** Resolves an MCP request's access token to its caller, or `null` if it isn't valid. */
    async authenticate(
      headers: Headers,
      method: string,
    ): Promise<{ user: AuthUser; caller: Caller } | null> {
      const token = await readToken(headers, method);
      if (!token) return null;

      const [row] = await db
        .select({ consent: oauthConsent, disabled: oauthClient.disabled, user })
        .from(oauthConsent)
        .innerJoin(oauthClient, eq(oauthClient.clientId, oauthConsent.clientId))
        .innerJoin(user, eq(user.id, oauthConsent.userId))
        .where(
          and(eq(oauthConsent.clientId, token.clientId), eq(oauthConsent.userId, token.userId)),
        )
        .orderBy(desc(oauthConsent.createdAt))
        .limit(1);
      if (!row || row.disabled || row.user.blockedAt) return null;

      // Access tokens can't be revoked. One from before a disconnect must not come back to life
      // when the user connects the app again.
      const { consent } = row;
      if (!consent.createdAt || token.issuedAt < consent.createdAt) return null;

      const current = now();
      if (shouldUpdateLastUsed(consent.lastUsedAt, current)) {
        await db
          .update(oauthConsent)
          .set({ lastUsedAt: current })
          .where(eq(oauthConsent.id, consent.id));
      }

      return {
        user: row.user,
        caller: {
          userId: row.user.id,
          apiKeyId: null,
          clientId: token.clientId,
          ownIdentitiesOnly: !hasFullMailAccess(token.scopes, parseScopes(consent.scopes)),
        },
      };
    },
  };
}

export type ConnectedAppService = ReturnType<typeof createConnectedAppService>;
