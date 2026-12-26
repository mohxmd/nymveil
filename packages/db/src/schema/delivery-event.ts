import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { deliveryProblems, type DeliveryProblem } from "@nymveil/core";

import { inList } from "./_helpers";
import { user } from "./auth";

/**
 * Delivery reports about an account's mail. Kept apart from the messages, so deleting a sent
 * message doesn't hide what happened to it.
 */
export const deliveryEvent = sqliteTable(
  "delivery_event",
  {
    /** The provider's id for the event, which it may report more than once. */
    id: text().primaryKey(),
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    problem: text().$type<DeliveryProblem>().notNull(),
    createdAt: integer({ mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("idx_delivery_event_user_id_created_at").on(table.userId, table.createdAt),
    index("idx_delivery_event_created_at").on(table.createdAt),
    check("chk_delivery_event_problem", inList(table.problem, deliveryProblems)),
  ],
);
