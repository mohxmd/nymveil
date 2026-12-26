import { eq, sql } from "drizzle-orm";

import { message, type Database } from "@nymveil/db";

/** Added up each time, because messages disappear in too many ways to keep a total right. */
export async function readStoredBytes(db: Database, userId: string): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${message.sizeBytes}), 0)` })
    .from(message)
    .where(eq(message.userId, userId));
  return row?.total ?? 0;
}
