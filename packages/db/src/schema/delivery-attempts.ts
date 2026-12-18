import { relations, sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

import {
  deliveryAttemptStatuses,
  deliveryFailureCodes,
  type DeliveryAttemptStatus,
  type DeliveryFailureCode,
  type DestinationProvider,
} from "@nymveil/core";

import { id, inList, timestamps } from "./_helpers";
import { destination } from "./destinations";
import { identity } from "./identities";
import { user } from "./auth";

/** Idempotent delivery audit log per inbound event and destination; never stores email bodies or raw responses. */
export const deliveryAttempt = sqliteTable(
  "delivery_attempt",
  {
    id: id(),
    deliveryKey: text().notNull(),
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
    status: text().$type<DeliveryAttemptStatus>().notNull().default("pending"),
    attemptedAt: integer({ mode: "timestamp_ms" }).notNull(),
    completedAt: integer({ mode: "timestamp_ms" }),
    errorCode: text().$type<DeliveryFailureCode>(),

    ...timestamps(),
  },
  (table) => [
    uniqueIndex("uidx_delivery_attempt_delivery_key").on(table.deliveryKey),
    index("idx_delivery_attempt_user_id_created_at").on(table.userId, table.createdAt),
    index("idx_delivery_attempt_identity_id").on(table.identityId),
    index("idx_delivery_attempt_destination_id").on(table.destinationId),
    index("idx_delivery_attempt_status_completed_at").on(table.status, table.completedAt, table.id),
    check("chk_delivery_attempt_status", inList(table.status, deliveryAttemptStatuses)),
    check(
      "chk_delivery_attempt_error_code",
      sql`${table.errorCode} IS NULL OR ${inList(table.errorCode, deliveryFailureCodes)}`,
    ),
  ],
);

export const deliveryAttemptRelations = relations(deliveryAttempt, ({ one }) => ({
  owner: one(user, {
    fields: [deliveryAttempt.userId],
    references: [user.id],
  }),
  identity: one(identity, {
    fields: [deliveryAttempt.identityId],
    references: [identity.id],
  }),
  destination: one(destination, {
    fields: [deliveryAttempt.destinationId],
    references: [destination.id],
  }),
}));
