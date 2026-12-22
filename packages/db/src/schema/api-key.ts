import { relations } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { apiKeyScopes, type ApiKeyScope } from "@nymveil/core";

import { id, inList, timestamps } from "./_helpers";
import { user } from "./auth";

/** Keys for agents and scripts. Only a SHA-256 hash is stored; the key is shown once. */
export const apiKey = sqliteTable(
  "api_key",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    name: text().notNull(),
    start: text().notNull(),
    keyHash: text().notNull(),
    scope: text().$type<ApiKeyScope>().notNull(),

    expiresAt: integer({ mode: "timestamp_ms" }),
    lastUsedAt: integer({ mode: "timestamp_ms" }),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_api_key_key_hash").on(table.keyHash),
    index("idx_api_key_user_id_created_at").on(table.userId, table.createdAt, table.id),
    index("idx_api_key_expires_at").on(table.expiresAt),
    check("chk_api_key_scope", inList(table.scope, apiKeyScopes)),
  ],
);

export const apiKeyRelations = relations(apiKey, ({ one }) => ({
  owner: one(user, {
    fields: [apiKey.userId],
    references: [user.id],
  }),
}));
