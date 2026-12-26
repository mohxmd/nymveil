import { and, asc, eq, inArray, lt, lte, notExists } from "drizzle-orm";
import { createLogger } from "evlog";

import type { MessageObjectBucket } from "#modules/identity/deletion";
import { retireAddresses } from "#modules/identity/retired";
import { deleteUsageBefore } from "#modules/usage/counter";
import {
  resolveCleanupPolicy,
  usageDay,
  type CleanupPolicy,
  type CleanupRunResult,
} from "@nymveil/core";
import {
  apiKey,
  deliveryEvent,
  identity,
  message,
  notificationAttempt,
  oauthClient,
  oauthClientAssertion,
  oauthConsent,
  oauthRefreshToken,
  type Database,
} from "@nymveil/db";

// D1 accepts at most 100 bound parameters per query, and the expiry UPDATE binds
// a few values beyond its id list.
const MAX_BATCH_SIZE = 90;

export interface CleanupDependencies {
  db: Database;
  messageBucket: MessageObjectBucket;
}

export function createScheduledCleanupHandler(dependencies: CleanupDependencies) {
  return async (): Promise<void> => {
    // Cron runs outside the Hono request logger.
    const log = createLogger({ job: "expiration-cleanup" });
    try {
      log.set({ cleanup: await runExpirationCleanup(dependencies) });
    } catch (error) {
      log.error(error instanceof Error ? error : String(error));
      throw error;
    } finally {
      log.emit();
    }
  };
}

/**
 * Materializes due expirations and prunes expired messages, old expired identities and
 * completed notification attempts (never torched tombstones).
 */
export async function runExpirationCleanup(
  { db, messageBucket }: CleanupDependencies,
  options: { now?: () => Date; policy?: Partial<CleanupPolicy> } = {},
): Promise<CleanupRunResult> {
  const current = options.now?.() ?? new Date();
  const resolved = resolveCleanupPolicy(options.policy);
  const policy = { ...resolved, batchSize: Math.min(resolved.batchSize, MAX_BATCH_SIZE) };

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

  const expiredMessages = await db
    .select({ id: message.id, storageKey: message.storageKey })
    .from(message)
    .where(lte(message.expiresAt, current))
    .orderBy(asc(message.expiresAt), asc(message.id))
    .limit(policy.batchSize);

  // Objects before rows: if the row delete fails, the next run finds the row and retries.
  const messageIds = expiredMessages.map((row) => row.id);
  if (messageIds.length > 0) {
    await messageBucket.delete(expiredMessages.map((row) => row.storageKey));
    await db.delete(message).where(inArray(message.id, messageIds));
  }

  const identityCutoff = new Date(current.getTime() - policy.expiredIdentityRetentionMs);
  // Only status="expired" rows are purged; torched rows remain as permanent address tombstones.
  const expiredToDelete = await db
    .select({ id: identity.id })
    .from(identity)
    .where(
      and(
        eq(identity.status, "expired"),
        lte(identity.expiresAt, identityCutoff),
        // Deleting the identity would cascade its message rows and orphan their R2 objects.
        notExists(
          db.select({ id: message.id }).from(message).where(eq(message.identityId, identity.id)),
        ),
      ),
    )
    .orderBy(asc(identity.expiresAt), asc(identity.id))
    .limit(policy.batchSize);

  const expiredIds = expiredToDelete.map((row) => row.id);
  if (expiredIds.length > 0) {
    await retireAddresses(db, inArray(identity.id, expiredIds));
    // Its owner may have brought one back since it was read.
    await db
      .delete(identity)
      .where(and(inArray(identity.id, expiredIds), eq(identity.status, "expired")));
  }

  const notificationCutoff = new Date(current.getTime() - policy.notificationRetentionMs);
  // Keep pending rows intact so in-flight notifications are never orphaned.
  const completedToDelete = await db
    .select({ id: notificationAttempt.id })
    .from(notificationAttempt)
    .where(
      and(
        inArray(notificationAttempt.status, ["succeeded", "failed"]),
        lte(notificationAttempt.completedAt, notificationCutoff),
      ),
    )
    .orderBy(asc(notificationAttempt.completedAt), asc(notificationAttempt.id))
    .limit(policy.batchSize);

  const attemptIds = completedToDelete.map((row) => row.id);
  if (attemptIds.length > 0) {
    await db.delete(notificationAttempt).where(inArray(notificationAttempt.id, attemptIds));
  }

  // Expired keys already fail authentication; they stay listed for a while so users see why.
  const apiKeyCutoff = new Date(current.getTime() - policy.expiredApiKeyRetentionMs);
  const expiredKeys = await db
    .select({ id: apiKey.id })
    .from(apiKey)
    .where(lte(apiKey.expiresAt, apiKeyCutoff))
    .orderBy(asc(apiKey.expiresAt), asc(apiKey.id))
    .limit(policy.batchSize);

  const apiKeyIds = expiredKeys.map((row) => row.id);
  if (apiKeyIds.length > 0) {
    await db.delete(apiKey).where(inArray(apiKey.id, apiKeyIds));
  }

  // Rotated tokens stay until they expire: seeing one again means it was stolen.
  await db.delete(oauthClientAssertion).where(lte(oauthClientAssertion.expiresAt, current));
  const deletedRefreshTokens = await db
    .delete(oauthRefreshToken)
    .where(lte(oauthRefreshToken.expiresAt, current))
    .returning({ id: oauthRefreshToken.id });

  // Anyone can register an app. One that created addresses stays, so it finds them again
  // when it is reconnected.
  const unusedClients = await db
    .select({ id: oauthClient.id })
    .from(oauthClient)
    .where(
      and(
        lte(
          oauthClient.createdAt,
          new Date(current.getTime() - policy.unusedOauthClientRetentionMs),
        ),
        notExists(
          db
            .select({ id: oauthConsent.id })
            .from(oauthConsent)
            .where(eq(oauthConsent.clientId, oauthClient.clientId)),
        ),
        notExists(
          db
            .select({ id: identity.id })
            .from(identity)
            .where(eq(identity.createdByClientId, oauthClient.clientId)),
        ),
      ),
    )
    .orderBy(asc(oauthClient.createdAt), asc(oauthClient.id))
    .limit(policy.batchSize);

  const unusedClientIds = unusedClients.map((row) => row.id);
  if (unusedClientIds.length > 0) {
    await db.delete(oauthClient).where(inArray(oauthClient.id, unusedClientIds));
  }

  // Daily counters only matter for today; a month of history is kept for support questions.
  const usageCutoff = new Date(current.getTime() - policy.usageCounterRetentionMs);
  const deletedUsageCounterCount = await deleteUsageBefore(db, usageDay(usageCutoff));
  await db.delete(deliveryEvent).where(lt(deliveryEvent.createdAt, usageCutoff));

  return {
    expiredIdentityCount: expired.length,
    deletedIdentityCount: expiredIds.length,
    deletedNotificationAttemptCount: attemptIds.length,
    deletedMessageCount: messageIds.length,
    deletedApiKeyCount: apiKeyIds.length,
    deletedRefreshTokenCount: deletedRefreshTokens.length,
    deletedOauthClientCount: unusedClientIds.length,
    deletedUsageCounterCount,
  };
}
