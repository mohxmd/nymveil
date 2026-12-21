import { relations, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import {
  notificationAttemptStatuses,
  notificationFailureCodes,
  type NotificationAttemptStatus,
  type NotificationFailureCode,
  type DestinationProvider,
} from "@nymveil/core";

import { id, inList, timestamps } from "./_helpers";
import { user } from "./auth";
import { destination } from "./destination";
import { identity } from "./identity";

/** Idempotent notification audit log per inbound event and destination; never stores email bodies or raw responses. */
export const notificationAttempt = sqliteTable(
  "notification_attempt",
  {
    id: id(),
    notificationKey: text().notNull(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    identityId: text()
      .notNull()
      .references(() => identity.id, { onDelete: "cascade" }),
    destinationId: text()
      .notNull()
      .references(() => destination.id, { onDelete: "cascade" }),

    provider: text().$type<DestinationProvider>().notNull(),
    status: text().$type<NotificationAttemptStatus>().notNull().default("pending"),
    attemptedAt: integer({ mode: "timestamp_ms" }).notNull(),
    completedAt: integer({ mode: "timestamp_ms" }),
    errorCode: text().$type<NotificationFailureCode>(),

    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_notification_attempt_notification_key").on(table.notificationKey),
    index("idx_notification_attempt_user_id_created_at").on(table.userId, table.createdAt),
    index("idx_notification_attempt_identity_id").on(table.identityId),
    index("idx_notification_attempt_destination_id").on(table.destinationId),
    index("idx_notification_attempt_status_completed_at").on(
      table.status,
      table.completedAt,
      table.id,
    ),
    check("chk_notification_attempt_status", inList(table.status, notificationAttemptStatuses)),
    check(
      "chk_notification_attempt_error_code",
      sql`${table.errorCode} IS NULL OR ${inList(table.errorCode, notificationFailureCodes)}`,
    ),
  ],
);

export const notificationAttemptRelations = relations(notificationAttempt, ({ one }) => ({
  owner: one(user, {
    fields: [notificationAttempt.userId],
    references: [user.id],
  }),
  identity: one(identity, {
    fields: [notificationAttempt.identityId],
    references: [identity.id],
  }),
  destination: one(destination, {
    fields: [notificationAttempt.destinationId],
    references: [destination.id],
  }),
}));
