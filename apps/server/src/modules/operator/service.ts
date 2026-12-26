import { count, desc, eq, inArray, or, sql } from "drizzle-orm";

import { normalizeRequiredId, NymveilError } from "@nymveil/core";
import { deliveryEvent, domain, identity, session, user, type Database } from "@nymveil/db";

const MAX_LISTED = 50;

export interface OperatorServiceOptions {
  now?: () => Date;
}

const accountNotFound = () => new NymveilError("not_found", "The account was not found.");

export function createOperatorService(
  db: Database,
  { now = () => new Date() }: OperatorServiceOptions = {},
) {
  async function setBlockedAt(userId: string, blockedAt: Date | null): Promise<string> {
    const [updated] = await db
      .update(user)
      .set({ blockedAt })
      .where(eq(user.id, normalizeRequiredId(userId, "userId")))
      .returning({ id: user.id });
    if (!updated) throw accountNotFound();
    return updated.id;
  }

  return {
    /** A report of abuse names an address, so that finds the account behind it too. */
    list(search = "") {
      const term = search.trim().toLowerCase();
      return db
        .select({
          id: user.id,
          name: user.name,
          email: user.email,
          addressCount: count(identity.id),
          blockedAt: user.blockedAt,
          sendingPausedReason: user.sendingPausedReason,
          createdAt: user.createdAt,
        })
        .from(user)
        .leftJoin(identity, eq(identity.userId, user.id))
        .where(
          term
            ? or(
                sql`instr(lower(${user.email}), ${term}) > 0`,
                inArray(
                  user.id,
                  db
                    .select({ id: identity.userId })
                    .from(identity)
                    .where(eq(identity.address, term)),
                ),
                inArray(
                  user.id,
                  db.select({ id: domain.userId }).from(domain).where(eq(domain.hostname, term)),
                ),
              )
            : undefined,
        )
        .groupBy(user.id)
        .orderBy(desc(user.createdAt), desc(user.id))
        .limit(MAX_LISTED);
    },

    async block(operatorId: string, userId: string): Promise<void> {
      if (operatorId === userId) {
        throw new NymveilError("conflict", "You can't block your own account.");
      }
      // Blocked first, so nobody can sign in again after their sessions are gone.
      const blockedId = await setBlockedAt(userId, now());
      await db.delete(session).where(eq(session.userId, blockedId));
    },

    /** Starts over: what paused the account no longer counts, or the next report would again. */
    async resumeSending(userId: string): Promise<void> {
      const [updated] = await db
        .update(user)
        .set({ sendingPausedReason: null })
        .where(eq(user.id, normalizeRequiredId(userId, "userId")))
        .returning({ id: user.id });
      if (!updated) throw accountNotFound();
      await db.delete(deliveryEvent).where(eq(deliveryEvent.userId, updated.id));
    },

    async unblock(userId: string): Promise<void> {
      await setBlockedAt(userId, null);
    },
  };
}

export type OperatorService = ReturnType<typeof createOperatorService>;
