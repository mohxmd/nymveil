import { sql } from "drizzle-orm";
import { check, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { user } from "./auth";

/**
 * Per-user usage counted in fixed periods (a UTC day such as `2026-12-22`), for
 * limits longer than Cloudflare's rate limiter windows. One atomic upsert per event.
 */
export const usageCounter = sqliteTable(
  "usage_counter",
  {
    userId: text()
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    metric: text().notNull(),
    period: text().notNull(),
    count: integer().notNull().default(0),
    updatedAt: integer({ mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.metric, table.period] }),
    check("chk_usage_counter_count", sql`${table.count} >= 0`),
  ],
);
