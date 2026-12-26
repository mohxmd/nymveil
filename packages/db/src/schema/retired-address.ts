import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Chosen names on shared domains whose identity was deleted. Nobody may take one again: they
 * would receive the previous owner's mail, password resets included. Only a hash is kept.
 */
export const retiredAddress = sqliteTable("retired_address", {
  addressHash: text().primaryKey(),
  retiredAt: integer({ mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});
