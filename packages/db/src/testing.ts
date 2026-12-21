import { join } from "node:path";

import { createClient } from "@libsql/client";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import { migrate } from "drizzle-orm/libsql/migrator";

import type { Database } from "./index";
import * as schema from "./schema";

/**
 * A fresh in-memory database with every migration applied. Uses libSQL because
 * it runs the same SQLite engine as D1 without a Workers runtime.
 */
export async function createTestDb(): Promise<Database> {
  const db = drizzle({ client: createClient({ url: ":memory:" }), schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: join(import.meta.dirname, "migrations") });
  // D1 enforces foreign keys; plain SQLite does not unless asked.
  await db.run(sql`PRAGMA foreign_keys = ON`);
  return db;
}
