import { and, eq, gt, gte, lt, sql } from "drizzle-orm";

import { usageCounter, type Database } from "@nymveil/db";

/** All mail an account received. Counted only while there is a limit. */
export const INBOUND_METRIC = "inbound";
/** Mail received on someone else's shared domain. */
export const INBOUND_SHARED_METRIC = "inbound_shared";
export const OUTBOUND_METRIC = "outbound";
/** Mail sent from someone else's shared domain. */
export const OUTBOUND_SHARED_METRIC = "outbound_shared";

/** Adds one and returns the new total, atomically, so concurrent mail cannot skip the limit. */
export async function incrementUsage(
  db: Database,
  input: { userId: string; metric: string; period: string; now: Date },
): Promise<number> {
  const [row] = await db
    .insert(usageCounter)
    .values({ ...input, count: 1, updatedAt: input.now })
    .onConflictDoUpdate({
      target: [usageCounter.userId, usageCounter.metric, usageCounter.period],
      set: { count: sql`${usageCounter.count} + 1`, updatedAt: input.now },
    })
    .returning({ count: usageCounter.count });
  return row?.count ?? 1;
}

/** Takes back one that `incrementUsage` counted, when it turned out not to happen. */
export async function decrementUsage(
  db: Database,
  input: { userId: string; metric: string; period: string },
): Promise<void> {
  await db
    .update(usageCounter)
    .set({ count: sql`${usageCounter.count} - 1` })
    .where(
      and(
        eq(usageCounter.userId, input.userId),
        eq(usageCounter.metric, input.metric),
        eq(usageCounter.period, input.period),
        gt(usageCounter.count, 0),
      ),
    );
}

/** The total of every period from `since` on. */
export async function sumUsage(
  db: Database,
  input: { userId: string; metric: string; since: string },
): Promise<number> {
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${usageCounter.count}), 0)` })
    .from(usageCounter)
    .where(
      and(
        eq(usageCounter.userId, input.userId),
        eq(usageCounter.metric, input.metric),
        gte(usageCounter.period, input.since),
      ),
    );
  return row?.total ?? 0;
}

export async function readUsage(
  db: Database,
  input: { userId: string; metric: string; period: string },
): Promise<number> {
  const [row] = await db
    .select({ count: usageCounter.count })
    .from(usageCounter)
    .where(
      and(
        eq(usageCounter.userId, input.userId),
        eq(usageCounter.metric, input.metric),
        eq(usageCounter.period, input.period),
      ),
    )
    .limit(1);
  return row?.count ?? 0;
}

/** Periods are ISO dates, so they compare correctly as strings. */
export async function deleteUsageBefore(db: Database, period: string): Promise<number> {
  const deleted = await db
    .delete(usageCounter)
    .where(lt(usageCounter.period, period))
    .returning({ userId: usageCounter.userId });
  return deleted.length;
}
