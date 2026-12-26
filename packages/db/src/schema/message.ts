import { relations } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import { messageDirections, type DeliveryProblem, type MessageDirection } from "@nymveil/core";

import { id, inList, timestamps } from "./_helpers";
import { user } from "./auth";
import { identity } from "./identity";

/** Inbox metadata for received and (later) sent mail. The email itself is encrypted in R2. */
export const message = sqliteTable(
  "message",
  {
    id: id(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    identityId: text()
      .notNull()
      .references(() => identity.id, { onDelete: "cascade" }),

    direction: text().$type<MessageDirection>().notNull(),
    dedupeKey: text().notNull(),
    rfcMessageId: text(),
    inReplyTo: text(),
    fromAddress: text().notNull(),
    toAddresses: text({ mode: "json" }).$type<string[]>().notNull(),
    subject: text(),
    preview: text(),
    sizeBytes: integer().notNull(),
    attachmentCount: integer().notNull().default(0),
    storageKey: text().notNull(),

    /** When the provider took a sent email. Empty on one means that nobody knows if it left. */
    sentAt: integer({ mode: "timestamp_ms" }),
    providerMessageId: text(),
    // Without a CHECK: SQLite can't add one to a table that exists.
    deliveryProblem: text().$type<DeliveryProblem>(),
    readAt: integer({ mode: "timestamp_ms" }),
    expiresAt: integer({ mode: "timestamp_ms" }).notNull(),
    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_message_dedupe_key").on(table.dedupeKey),
    index("idx_message_identity_id_created_at").on(table.identityId, table.createdAt, table.id),
    index("idx_message_user_id_created_at").on(table.userId, table.createdAt, table.id),
    // Covers adding up an account's storage, which happens for every email it receives.
    index("idx_message_user_id_size_bytes").on(table.userId, table.sizeBytes),
    index("idx_message_expires_at").on(table.expiresAt, table.id),
    index("idx_message_provider_message_id").on(table.providerMessageId),
    check("chk_message_direction", inList(table.direction, messageDirections)),
  ],
);

export const messageRelations = relations(message, ({ one }) => ({
  owner: one(user, {
    fields: [message.userId],
    references: [user.id],
  }),
  identity: one(identity, {
    fields: [message.identityId],
    references: [identity.id],
  }),
}));
