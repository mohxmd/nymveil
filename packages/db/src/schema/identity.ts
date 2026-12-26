import { relations, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { identityStatuses, type IdentityStatus } from "@nymveil/core";

import { id, inList, timestamps } from "./_helpers";
import { apiKey } from "./api-key";
import { user } from "./auth";
import { domain } from "./domain";
import { identityDestination } from "./identity-destination";
import { oauthClient } from "./oauth";

/** Torched rows are kept forever, so their address is never reused. */
export const identity = sqliteTable(
  "identity",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    domainId: text()
      .notNull()
      .references(() => domain.id, { onDelete: "restrict" }),

    localPart: text().notNull(),
    nameChosen: integer({ mode: "boolean" }).notNull().default(false),
    address: text().notNull(),
    label: text().notNull(),

    status: text().$type<IdentityStatus>().notNull().default("active"),
    expiresAt: integer({ mode: "timestamp_ms" }),
    torchedAt: integer({ mode: "timestamp_ms" }),
    // Cleared when the key is deleted; the identity stays in the user's account.
    createdByApiKeyId: text().references(() => apiKey.id, { onDelete: "set null" }),
    // The connected app that created it, by OAuth client id.
    createdByClientId: text().references(() => oauthClient.clientId, { onDelete: "set null" }),
    // Copied, so it still says who made the address after the key or app is gone.
    createdByName: text(),
    messageRetentionHours: integer().notNull().default(720),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_identity_address").on(table.address),
    uniqueIndex("uidx_identity_domain_id_local_part").on(table.domainId, table.localPart),
    index("idx_identity_user_id_created_at").on(table.userId, table.createdAt, table.id),
    index("idx_identity_domain_id").on(table.domainId),
    index("idx_identity_status_expires_at").on(table.status, table.expiresAt),
    index("idx_identity_created_by_api_key_id").on(table.createdByApiKeyId),
    index("idx_identity_created_by_client_id").on(table.createdByClientId),
    check("chk_identity_status", inList(table.status, identityStatuses)),
    check(
      "chk_identity_torched_at",
      sql`${table.status} != 'torched' OR ${table.torchedAt} IS NOT NULL`,
    ),
  ],
);

export const identityRelations = relations(identity, ({ one, many }) => ({
  owner: one(user, {
    fields: [identity.userId],
    references: [user.id],
  }),
  domain: one(domain, {
    fields: [identity.domainId],
    references: [domain.id],
  }),
  destinations: many(identityDestination),
}));
