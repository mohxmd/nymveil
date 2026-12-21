import { drizzle, type AnyD1Database } from "drizzle-orm/d1";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";

import * as schema from "./schema";

export function createDb(binding: AnyD1Database) {
  return drizzle(binding, { schema, casing: "snake_case" });
}

/** Any async SQLite driver over the Nymveil schema: D1 in Workers, libSQL in tests. */
export type Database = BaseSQLiteDatabase<"async", unknown, typeof schema>;
export * from "./schema";
