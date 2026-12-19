import { and, asc, eq, inArray, lte } from "drizzle-orm";
import { createLogger } from "evlog";

import { resolveCleanupPolicy, type CleanupPolicy, type CleanupRunResult } from "@nymveil/core";
import { deliveryAttempt, identity, type Database } from "@nymveil/db";

export interface ScheduledCleanupJob {
  run(): Promise<CleanupRunResult>;
}

export function createScheduledCleanupHandler(job: ScheduledCleanupJob) {
  // The controller is unused: every run is idempotent and batch-limited.
  return async (_controller: ScheduledController): Promise<void> => {
    // Cron runs outside the Hono request logger.
    const log = createLogger({ job: "expiration-cleanup" });
    try {
      log.set({ cleanup: await job.run() });
    } catch (error) {
      log.error(error instanceof Error ? error : String(error));
      throw error;
    } finally {
      log.emit();
    }
  };
}

/** Materializes due expirations and prunes old expired identities and completed delivery logs (never torched tombstones). */
export async function runExpirationCleanup(
  db: Database,
  options: { now?: () => Date; policy?: Partial<CleanupPolicy> } = {},
): Promise<CleanupRunResult> {
  const current = (options.now ?? (() => new Date()))();
  const policy = resolveCleanupPolicy(options.policy);

  const dueIdentities = await db
    .select({ id: identity.id })
    .from(identity)
    .where(and(eq(identity.status, "active"), lte(identity.expiresAt, current)))
    .orderBy(asc(identity.expiresAt), asc(identity.id))
    .limit(policy.batchSize);

  // Re-checking status and expiry in the UPDATE guards against a concurrent torch or extension.
  const dueIds = dueIdentities.map((row) => row.id);
  const expired =
    dueIds.length === 0
      ? []
      : await db
          .update(identity)
          .set({ status: "expired", updatedAt: current })
          .where(
            and(
              inArray(identity.id, dueIds),
              eq(identity.status, "active"),
              lte(identity.expiresAt, current),
            ),
          )
          .returning({ id: identity.id });

  const identityCutoff = new Date(current.getTime() - policy.expiredIdentityRetentionMs);
  // Only status="expired" rows are purged; torched rows remain as permanent address tombstones.
  const expiredToDelete = await db
    .select({ id: identity.id })
    .from(identity)
    .where(and(eq(identity.status, "expired"), lte(identity.expiresAt, identityCutoff)))
    .orderBy(asc(identity.expiresAt), asc(identity.id))
    .limit(policy.batchSize);

  const expiredIds = expiredToDelete.map((row) => row.id);
  if (expiredIds.length > 0) {
    await db.delete(identity).where(inArray(identity.id, expiredIds));
  }

  const deliveryCutoff = new Date(current.getTime() - policy.deliveryMetadataRetentionMs);
  // Keep pending rows intact so in-flight deliveries are never orphaned.
  const completedToDelete = await db
    .select({ id: deliveryAttempt.id })
    .from(deliveryAttempt)
    .where(
      and(
        inArray(deliveryAttempt.status, ["succeeded", "failed"]),
        lte(deliveryAttempt.completedAt, deliveryCutoff),
      ),
    )
    .orderBy(asc(deliveryAttempt.completedAt), asc(deliveryAttempt.id))
    .limit(policy.batchSize);

  const attemptIds = completedToDelete.map((row) => row.id);
  if (attemptIds.length > 0) {
    await db.delete(deliveryAttempt).where(inArray(deliveryAttempt.id, attemptIds));
  }

  return {
    expiredIdentityCount: expired.length,
    deletedIdentityCount: expiredIds.length,
    deletedDeliveryMetadataCount: attemptIds.length,
  };
}
