import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from "drizzle-orm/sqlite-core";

import { session, user } from "./auth";

/**
 * Tables of Better Auth's `jwt` and `mcp` plugins, which let apps connect over OAuth. Its
 * adapter reads and writes lists and objects as JSON text itself, so those columns are
 * plain `text()`. Tokens and client secrets are stored hashed.
 */

const date = () => integer({ mode: "timestamp_ms" });
const boolean = () => integer({ mode: "boolean" });

/** Signing keys for access tokens. Private keys are encrypted with the auth secret. */
export const jwks = sqliteTable("jwks", {
  id: text().primaryKey(),
  publicKey: text().notNull(),
  privateKey: text().notNull(),
  createdAt: date().notNull(),
  expiresAt: date(),
  alg: text(),
  crv: text(),
});

/** An app that can ask to be connected. Its name and links are its own claims. */
export const oauthClient = sqliteTable(
  "oauth_client",
  {
    id: text().primaryKey(),
    clientId: text().notNull(),
    clientSecret: text(),
    clientDiscoveryId: text(),
    disabled: boolean().default(false),
    skipConsent: boolean(),
    enableEndSession: boolean(),
    subjectType: text(),
    scopes: text(),
    clientCredentialsScopes: text(),
    userId: text().references(() => user.id, { onDelete: "set null" }),
    createdAt: date(),
    updatedAt: date(),
    name: text(),
    uri: text(),
    icon: text(),
    contacts: text(),
    tos: text(),
    policy: text(),
    softwareId: text(),
    softwareVersion: text(),
    softwareStatement: text(),
    redirectUris: text().notNull(),
    postLogoutRedirectUris: text(),
    backchannelLogoutUri: text(),
    backchannelLogoutSessionRequired: boolean(),
    tokenEndpointAuthMethod: text(),
    applicationType: text(),
    jwks: text(),
    jwksUri: text(),
    grantTypes: text(),
    responseTypes: text(),
    requirePKCE: boolean(),
    dpopBoundAccessTokens: boolean().default(false),
    referenceId: text(),
    metadata: text(),
  },
  (table) => [
    uniqueIndex("uidx_oauth_client_client_id").on(table.clientId),
    index("idx_oauth_client_user_id").on(table.userId),
    index("idx_oauth_client_created_at").on(table.createdAt),
  ],
);

/** What tokens are for. Nymveil has one: its MCP address. */
export const oauthResource = sqliteTable(
  "oauth_resource",
  {
    id: text().primaryKey(),
    identifier: text().notNull(),
    name: text().notNull(),
    accessTokenTtl: integer(),
    refreshTokenTtl: integer(),
    signingAlgorithm: text(),
    signingKeyId: text(),
    allowedScopes: text(),
    customClaims: text(),
    dpopBoundAccessTokensRequired: boolean().default(false),
    disabled: boolean().default(false),
    createdAt: date(),
    updatedAt: date(),
    policyVersion: integer().default(1),
    metadata: text(),
  },
  (table) => [uniqueIndex("uidx_oauth_resource_identifier").on(table.identifier)],
);

export const oauthClientResource = sqliteTable(
  "oauth_client_resource",
  {
    id: text().primaryKey(),
    clientId: clientReference(),
    resourceId: text()
      .notNull()
      .references(() => oauthResource.identifier, { onDelete: "cascade" }),
    metadata: text(),
    createdAt: date(),
  },
  (table) => [
    uniqueIndex("uidx_oauth_client_resource_client_id_resource_id").on(
      table.clientId,
      table.resourceId,
    ),
    index("idx_oauth_client_resource_resource_id").on(table.resourceId),
  ],
);

export const oauthRefreshToken = sqliteTable(
  "oauth_refresh_token",
  {
    id: text().primaryKey(),
    token: text().notNull(),
    clientId: clientReference(),
    sessionId: text().references(() => session.id, { onDelete: "set null" }),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text(),
    requestedUserInfoClaims: text(),
    expiresAt: date(),
    createdAt: date(),
    revoked: date(),
    rotatedAt: date(),
    rotationReplayResponse: text(),
    rotationReplayExpiresAt: date(),
    authTime: date(),
    confirmation: text(),
    scopes: text().notNull(),
  },
  (table) => [
    uniqueIndex("uidx_oauth_refresh_token_token").on(table.token),
    index("idx_oauth_refresh_token_client_id").on(table.clientId),
    index("idx_oauth_refresh_token_session_id").on(table.sessionId),
    index("idx_oauth_refresh_token_user_id").on(table.userId),
    index("idx_oauth_refresh_token_authorization_code_id").on(table.authorizationCodeId),
    index("idx_oauth_refresh_token_expires_at").on(table.expiresAt),
  ],
);

/** Only for tokens without a resource. Nymveil always sets one, so this stays empty. */
export const oauthAccessToken = sqliteTable(
  "oauth_access_token",
  {
    id: text().primaryKey(),
    token: text().notNull(),
    clientId: clientReference(),
    sessionId: text().references(() => session.id, { onDelete: "set null" }),
    userId: text().references(() => user.id, { onDelete: "cascade" }),
    referenceId: text(),
    authorizationCodeId: text(),
    resources: text(),
    requestedUserInfoClaims: text(),
    refreshId: text().references(() => oauthRefreshToken.id, { onDelete: "cascade" }),
    expiresAt: date(),
    createdAt: date(),
    revoked: date(),
    confirmation: text(),
    scopes: text().notNull(),
  },
  (table) => [
    uniqueIndex("uidx_oauth_access_token_token").on(table.token),
    index("idx_oauth_access_token_client_id").on(table.clientId),
    index("idx_oauth_access_token_session_id").on(table.sessionId),
    index("idx_oauth_access_token_user_id").on(table.userId),
    index("idx_oauth_access_token_authorization_code_id").on(table.authorizationCodeId),
    index("idx_oauth_access_token_refresh_id").on(table.refreshId),
  ],
);

/** A user's connection to an app. Without this row, none of the app's tokens work. */
export const oauthConsent = sqliteTable(
  "oauth_consent",
  {
    id: text().primaryKey(),
    clientId: clientReference(),
    userId: text().references(() => user.id, { onDelete: "cascade" }),
    referenceId: text(),
    resources: text(),
    requestedUserInfoClaims: text(),
    scopes: text().notNull(),
    createdAt: date(),
    updatedAt: date(),
    /** Ours, not Better Auth's. */
    lastUsedAt: date(),
  },
  (table) => [
    index("idx_oauth_consent_client_id").on(table.clientId),
    index("idx_oauth_consent_user_id").on(table.userId),
  ],
);

export const oauthClientAssertion = sqliteTable(
  "oauth_client_assertion",
  {
    id: text().primaryKey(),
    expiresAt: date().notNull(),
  },
  (table) => [index("idx_oauth_client_assertion_expires_at").on(table.expiresAt)],
);

function clientReference() {
  return text()
    .notNull()
    .references((): AnySQLiteColumn => oauthClient.clientId, { onDelete: "cascade" });
}
