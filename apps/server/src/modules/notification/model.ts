import { z } from "@hono/zod-openapi";

import {
  notificationAttemptStatuses,
  notificationFailureCodes,
  type NotificationAttemptRecord,
} from "@nymveil/core";

export const DEFAULT_NOTIFICATION_ATTEMPT_LIMIT = 50;
export const MAX_NOTIFICATION_ATTEMPT_LIMIT = 100;

const timestamp = z.iso.datetime({ offset: true });

const notificationAttempt = z
  .object({
    id: z.string(),
    identityId: z.string(),
    destinationId: z.string(),
    provider: z.string().min(1),
    status: z.enum(notificationAttemptStatuses),
    attemptedAt: timestamp,
    completedAt: timestamp.nullable(),
    errorCode: z.enum(notificationFailureCodes).nullable(),
  })
  .openapi("NotificationAttempt");

export const NotificationModel = {
  listQuery: z.object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_NOTIFICATION_ATTEMPT_LIMIT)
      .default(DEFAULT_NOTIFICATION_ATTEMPT_LIMIT)
      .openapi({ param: { name: "limit", in: "query" } }),
  }),
  attemptListResponse: z.object({ attempts: z.array(notificationAttempt) }),
} as const;

export type NotificationModel = {
  [K in keyof typeof NotificationModel]: z.infer<(typeof NotificationModel)[K]>;
};

export function serializeNotificationAttempt(attempt: NotificationAttemptRecord) {
  return {
    id: attempt.id,
    identityId: attempt.identityId,
    destinationId: attempt.destinationId,
    provider: attempt.provider,
    status: attempt.status,
    attemptedAt: attempt.attemptedAt.toISOString(),
    completedAt: attempt.completedAt?.toISOString() ?? null,
    errorCode: attempt.errorCode,
  };
}
