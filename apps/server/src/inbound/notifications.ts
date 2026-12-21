import { and, eq } from "drizzle-orm";

import { encodeHex, sha256 } from "#lib/crypto";
import {
  NymveilError,
  type NotificationAttemptRecord,
  type NotificationFailureCode,
  type DestinationRecord,
} from "@nymveil/core";
import { notificationAttempt, type Database } from "@nymveil/db";

import type { NotificationOverallStatus, NotificationRequest, DestinationNotifier } from "./types";

export type NotificationOutcomeStatus = "succeeded" | "failed" | "duplicate";

export interface NotificationOutcome {
  destinationId: string;
  provider: DestinationRecord["provider"];
  status: NotificationOutcomeStatus;
  attempt: NotificationAttemptRecord | null;
}

interface NotificationOrchestrationResult {
  status: NotificationOverallStatus;
  outcomes: NotificationOutcome[];
}

export interface NotificationAttemptStore {
  findByNotificationKey(notificationKey: string): Promise<NotificationAttemptRecord | null>;
  /** Claims the notification key; resolves `null` if another worker already claimed it. */
  create(attempt: NotificationAttemptRecord): Promise<NotificationAttemptRecord | null>;
  update(attempt: NotificationAttemptRecord): Promise<NotificationAttemptRecord>;
}

export interface NotificationOrchestratorDependencies {
  readonly attemptStore: NotificationAttemptStore;
  readonly notify: DestinationNotifier;
  readonly now?: () => Date;
  readonly generateId?: () => string;
}

/**
 * Idempotency key for one message, identity, and destination. Hashed because the
 * Message-ID is sender-controlled and unbounded; the identity is included so one
 * email addressed to two aliases notifies for each of them.
 */
export async function createNotificationKey(
  eventId: string,
  identityId: string,
  destinationId: string,
): Promise<string> {
  return encodeHex(await sha256(`${eventId}\n${identityId}\n${destinationId}`));
}

export function createNotificationAttemptStore(db: Database): NotificationAttemptStore {
  return {
    async findByNotificationKey(notificationKey) {
      const [row] = await db
        .select()
        .from(notificationAttempt)
        .where(eq(notificationAttempt.notificationKey, notificationKey))
        .limit(1);
      return row ?? null;
    },

    async create(record) {
      const [row] = await db
        .insert(notificationAttempt)
        .values(record)
        .onConflictDoNothing({ target: notificationAttempt.notificationKey })
        .returning();
      return row ?? null;
    },

    async update(record) {
      const [row] = await db
        .update(notificationAttempt)
        .set({
          status: record.status,
          attemptedAt: record.attemptedAt,
          completedAt: record.completedAt,
          errorCode: record.errorCode,
          updatedAt: record.updatedAt,
        })
        .where(
          and(eq(notificationAttempt.id, record.id), eq(notificationAttempt.userId, record.userId)),
        )
        .returning();

      if (!row) {
        throw new NymveilError("not_found", "The notification attempt was not found.");
      }
      return row;
    },
  };
}

function overallStatus(outcomes: NotificationOutcome[]): NotificationOverallStatus {
  if (outcomes.length === 0) return "failed";
  if (outcomes.every((outcome) => outcome.status === "duplicate")) return "deduplicated";

  const succeeded = outcomes.some((outcome) => outcome.status === "succeeded");
  const failed = outcomes.some((outcome) => outcome.status === "failed");

  if (succeeded && failed) return "partially_failed";
  if (succeeded) return "succeeded";
  return "failed";
}

export function createNotificationOrchestrator({
  attemptStore,
  notify,
  now = () => new Date(),
  generateId = () => crypto.randomUUID(),
}: NotificationOrchestratorDependencies) {
  async function notifyDestination(
    event: NotificationRequest,
    destination: DestinationRecord,
  ): Promise<NotificationOutcome> {
    const outcome = (
      status: NotificationOutcomeStatus,
      attempt: NotificationAttemptRecord | null,
    ): NotificationOutcome => ({
      destinationId: destination.id,
      provider: destination.provider,
      status,
      attempt,
    });

    const key = await createNotificationKey(event.eventId, event.identityId, destination.id);
    const existing = await attemptStore.findByNotificationKey(key);
    if (existing) return outcome("duplicate", existing);

    // Claim the key before sending so concurrent Worker retries never double-send.
    const startedAt = now();
    const attempt = await attemptStore.create({
      id: generateId(),
      notificationKey: key,
      userId: destination.userId,
      identityId: event.identityId,
      destinationId: destination.id,
      provider: destination.provider,
      status: "pending",
      attemptedAt: startedAt,
      completedAt: null,
      errorCode: null,
      createdAt: startedAt,
      updatedAt: startedAt,
    });

    if (!attempt) {
      return outcome("duplicate", await attemptStore.findByNotificationKey(key));
    }

    let errorCode: NotificationFailureCode | null = null;
    // Dashboard destinations have no transport; the recorded attempt is what the UI shows.
    if (destination.provider !== "dashboard") {
      try {
        errorCode = await notify(event, destination);
      } catch {
        errorCode = "transport_error";
      }
    }

    const completedAt = now();
    const status = errorCode === null ? "succeeded" : "failed";
    const record = await attemptStore.update({
      ...attempt,
      status,
      completedAt,
      errorCode,
      updatedAt: completedAt,
    });
    return outcome(status, record);
  }

  return {
    async send(
      event: NotificationRequest,
      destinations: readonly DestinationRecord[],
    ): Promise<NotificationOrchestrationResult> {
      const outcomes = await Promise.all(
        destinations.map(async (destination): Promise<NotificationOutcome> => {
          try {
            return await notifyDestination(event, destination);
          } catch {
            // Isolate failures so one broken destination never blocks the others.
            return {
              destinationId: destination.id,
              provider: destination.provider,
              status: "failed",
              attempt: null,
            };
          }
        }),
      );

      return { status: overallStatus(outcomes), outcomes };
    },
  };
}
