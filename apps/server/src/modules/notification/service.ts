import { desc, eq } from "drizzle-orm";

import { normalizeRequiredId, NymveilError, type NotificationAttemptRecord } from "@nymveil/core";
import { notificationAttempt, type Database } from "@nymveil/db";

import { DEFAULT_NOTIFICATION_ATTEMPT_LIMIT, MAX_NOTIFICATION_ATTEMPT_LIMIT } from "./model";

export function createNotificationService(db: Database) {
  return {
    async listRecentAttempts(
      userId: string,
      limit = DEFAULT_NOTIFICATION_ATTEMPT_LIMIT,
    ): Promise<NotificationAttemptRecord[]> {
      const ownerId = normalizeRequiredId(userId, "userId");

      if (!Number.isInteger(limit) || limit < 1 || limit > MAX_NOTIFICATION_ATTEMPT_LIMIT) {
        throw new NymveilError("invalid_input", "The notification attempt limit is invalid.");
      }

      return db
        .select()
        .from(notificationAttempt)
        .where(eq(notificationAttempt.userId, ownerId))
        .orderBy(desc(notificationAttempt.createdAt), desc(notificationAttempt.id))
        .limit(limit);
    },
  };
}

export type NotificationService = ReturnType<typeof createNotificationService>;
