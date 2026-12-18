import { createClient, type Config } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";

import * as schema from "./schema";

export function createDb(config: Config) {
  return drizzle({ client: createClient(config), schema, casing: "snake_case" });
}

export type Database = ReturnType<typeof createDb>;
export * from "./schema";
