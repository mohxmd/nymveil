import {
  NymveilError,
  type DeliveryAttemptRecord,
  type DeliveryFailureCode,
  type DestinationRecord,
} from "@nymveil/core";
import { deliveryAttempt, type Database } from "@nymveil/db";
import type { NotificationResult } from "@nymveil/notifications";
import { and, eq } from "drizzle-orm";

import { encodeHex, sha256 } from "../lib/crypto";
import type { NymveilDeliveryEvent, NymveilNotificationDispatcher } from "./notifications";

const notificationChannels = new Set(["discord", "telegram"]);

export type DeliveryOutcomeStatus = "succeeded" | "failed" | "duplicate";
export type DeliveryOverallStatus = "succeeded" | "partially_failed" | "failed" | "deduplicated";

export interface NymveilDeliveryRequest extends NymveilDeliveryEvent {
  eventId: string;
  identityId: string;
}

export interface DeliveryOutcome {
  destinationId: string;
  provider: DestinationRecord["provider"];
  status: DeliveryOutcomeStatus;
  attempt: DeliveryAttemptRecord | null;
}

export interface DeliveryOrchestrationResult {
  status: DeliveryOverallStatus;
  outcomes: DeliveryOutcome[];
}

export interface DeliveryAttemptStore {
  findByDeliveryKey(deliveryKey: string): Promise<DeliveryAttemptRecord | null>;
  /** Claims the delivery key; resolves `null` if another worker already claimed it. */
  create(attempt: DeliveryAttemptRecord): Promise<DeliveryAttemptRecord | null>;
  update(attempt: DeliveryAttemptRecord): Promise<DeliveryAttemptRecord>;
}

export interface DeliveryOrchestratorDependencies {
  readonly attemptStore: DeliveryAttemptStore;
  readonly notificationDispatcher: NymveilNotificationDispatcher;
  readonly now?: () => Date;
  readonly generateId?: () => string;
}

/**
 * Idempotency key for one message, identity, and destination. Hashed because the
 * Message-ID is sender-controlled and unbounded; the identity is included so one
 * email addressed to two aliases is delivered for each of them.
 */
export async function createDeliveryKey(
  eventId: string,
  identityId: string,
  destinationId: string,
): Promise<string> {
  return encodeHex(await sha256(`${eventId}\n${identityId}\n${destinationId}`));
}

export function createDeliveryAttemptStore(db: Database): DeliveryAttemptStore {
  return {
    async findByDeliveryKey(deliveryKey) {
      const [row] = await db
        .select()
        .from(deliveryAttempt)
        .where(eq(deliveryAttempt.deliveryKey, deliveryKey))
        .limit(1);
      return row ?? null;
    },

    async create(record) {
      const [row] = await db
        .insert(deliveryAttempt)
        .values(record)
        .onConflictDoNothing({ target: deliveryAttempt.deliveryKey })
        .returning();
      return row ?? null;
    },

    async update(record) {
      const [row] = await db
        .update(deliveryAttempt)
        .set({
          status: record.status,
          attemptedAt: record.attemptedAt,
          completedAt: record.completedAt,
          errorCode: record.errorCode,
          updatedAt: record.updatedAt,
        })
        .where(and(eq(deliveryAttempt.id, record.id), eq(deliveryAttempt.userId, record.userId)))
        .returning();

      if (!row) {
        throw new NymveilError("not_found", "The delivery attempt was not found.");
      }
      return row;
    },
  };
}

/** Best-effort classification of provider error text into a stable, storable code. */
function failureCode(result: NotificationResult): DeliveryFailureCode {
  const error = result.error?.toLowerCase() ?? "";

  if (error.includes("not configured") || error.includes("configuration")) {
    return "configuration_error";
  }
  if (error.includes("rate") || error.includes("429")) {
    return "provider_rate_limited";
  }
  if (error.includes("timeout")) {
    return "provider_timeout";
  }
  if (error.includes("unavailable") || error.includes("503")) {
    return "provider_unavailable";
  }
  if (error.includes("reject") || error.includes("invalid")) {
    return "provider_rejected";
  }
  return "transport_error";
}

function overallStatus(outcomes: DeliveryOutcome[]): DeliveryOverallStatus {
  if (outcomes.length === 0) return "failed";
  if (outcomes.every((outcome) => outcome.status === "duplicate")) return "deduplicated";

  const succeeded = outcomes.some((outcome) => outcome.status === "succeeded");
  const failed = outcomes.some((outcome) => outcome.status === "failed");

  if (succeeded && failed) return "partially_failed";
  if (succeeded) return "succeeded";
  return "failed";
}

export function createDeliveryOrchestrator({
  attemptStore,
  notificationDispatcher,
  now = () => new Date(),
  generateId = () => crypto.randomUUID(),
}: DeliveryOrchestratorDependencies) {
  async function deliverToDestination(
    event: NymveilDeliveryRequest,
    destination: DestinationRecord,
  ): Promise<DeliveryOutcome> {
    const outcome = (
      status: DeliveryOutcomeStatus,
      attempt: DeliveryAttemptRecord | null,
    ): DeliveryOutcome => ({
      destinationId: destination.id,
      provider: destination.provider,
      status,
      attempt,
    });

    const key = await createDeliveryKey(event.eventId, event.identityId, destination.id);
    const existing = await attemptStore.findByDeliveryKey(key);
    if (existing) return outcome("duplicate", existing);

    // Claim the key before sending so concurrent Worker retries never double-send.
    const startedAt = now();
    const attempt = await attemptStore.create({
      id: generateId(),
      deliveryKey: key,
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
      return outcome("duplicate", await attemptStore.findByDeliveryKey(key));
    }
    const claimed = attempt;

    async function complete(errorCode: DeliveryFailureCode | null): Promise<DeliveryOutcome> {
      const completedAt = now();
      const status = errorCode === null ? "succeeded" : "failed";
      const record = await attemptStore.update({
        ...claimed,
        status,
        completedAt,
        errorCode,
        updatedAt: completedAt,
      });
      return outcome(status, record);
    }

    // Dashboard deliveries have no transport; the recorded attempt is what the UI shows.
    if (destination.provider === "dashboard") {
      return complete(null);
    }
    if (!notificationChannels.has(destination.provider)) {
      return complete("configuration_error");
    }

    let result: NotificationResult | undefined;
    try {
      [result] = await notificationDispatcher.dispatch(event, destination);
    } catch {
      return complete("transport_error");
    }

    if (!result) return complete("provider_rejected");
    return complete(result.success ? null : failureCode(result));
  }

  return {
    async deliver(
      event: NymveilDeliveryRequest,
      destinations: readonly DestinationRecord[],
    ): Promise<DeliveryOrchestrationResult> {
      const outcomes = await Promise.all(
        destinations.map(async (destination): Promise<DeliveryOutcome> => {
          try {
            return await deliverToDestination(event, destination);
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
