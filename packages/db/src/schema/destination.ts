import { relations, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import type { DestinationProvider } from "@nymveil/core";

import { id, timestamps } from "./_helpers";
import { user } from "./auth";
import { identityDestination } from "./identity-destination";

/** User-owned delivery targets. `targetRef` stores non-secret IDs only; credentials live in `destination_configuration`. */
export const destination = sqliteTable(
  "destination",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    provider: text().$type<DestinationProvider>().notNull(),
    label: text().notNull(),
    targetRef: text(),

    enabled: integer({ mode: "boolean" }).notNull().default(true),
    includeVerificationCode: integer({ mode: "boolean" }).notNull().default(false),
    ...timestamps(),
  },
  (table) => [
    index("idx_destination_user_id_created_at").on(table.userId, table.createdAt, table.id),
    // The inbox is system-managed: exactly one per user.
    uniqueIndex("uidx_destination_user_id_inbox")
      .on(table.userId)
      .where(sql`${table.provider} = 'inbox'`),
    check("chk_destination_provider_nonempty", sql`length(trim(${table.provider})) > 0`),
  ],
);

export const destinationRelations = relations(destination, ({ one, many }) => ({
  owner: one(user, {
    fields: [destination.userId],
    references: [user.id],
  }),
  identities: many(identityDestination),
}));
