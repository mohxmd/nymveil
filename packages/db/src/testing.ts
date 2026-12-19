import { join } from "node:path";

import { migrate } from "drizzle-orm/libsql/migrator";

import { createDb } from "./index";

/** A fresh in-memory database with every migration applied. */
export async function createTestDb() {
  const db = createDb({ url: ":memory:" });
  await migrate(db, { migrationsFolder: join(import.meta.dirname, "migrations") });
  return db;
}
