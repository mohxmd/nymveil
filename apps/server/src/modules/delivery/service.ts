import { desc, eq } from "drizzle-orm";

import { normalizeRequiredId, NymveilError, type DeliveryAttemptRecord } from "@nymveil/core";
import { deliveryAttempt, type Database } from "@nymveil/db";

import { DEFAULT_DELIVERY_ATTEMPT_LIMIT, MAX_DELIVERY_ATTEMPT_LIMIT } from "./model";

export function createDeliveryService(db: Database) {
  return {
    async listRecentAttempts(
      userId: string,
      limit = DEFAULT_DELIVERY_ATTEMPT_LIMIT,
    ): Promise<DeliveryAttemptRecord[]> {
      const ownerId = normalizeRequiredId(userId, "userId");

      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_DELIVERY_ATTEMPT_LIMIT) {
        throw new NymveilError("invalid_input", "The delivery attempt limit is invalid.");
      }

      return db
        .select()
        .from(deliveryAttempt)
        .where(eq(deliveryAttempt.userId, ownerId))
        .orderBy(desc(deliveryAttempt.createdAt), desc(deliveryAttempt.id))
        .limit(limit);
    },
  };
}

export type DeliveryService = ReturnType<typeof createDeliveryService>;
