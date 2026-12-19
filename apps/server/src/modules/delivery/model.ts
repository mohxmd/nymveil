import { z } from "@hono/zod-openapi";

import {
  deliveryAttemptStatuses,
  deliveryFailureCodes,
  type DeliveryAttemptRecord,
} from "@nymveil/core";

export const DEFAULT_DELIVERY_ATTEMPT_LIMIT = 50;
export const MAX_DELIVERY_ATTEMPT_LIMIT = 100;

const timestamp = z.iso.datetime({ offset: true });

const deliveryAttempt = z
  .object({
    id: z.string(),
    identityId: z.string(),
    destinationId: z.string(),
    provider: z.string().min(1),
    status: z.enum(deliveryAttemptStatuses),
    attemptedAt: timestamp,
    completedAt: timestamp.nullable(),
    errorCode: z.enum(deliveryFailureCodes).nullable(),
  })
  .openapi("DeliveryAttempt");

export const DeliveryModel = {
  listQuery: z.object({
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_DELIVERY_ATTEMPT_LIMIT)
      .default(DEFAULT_DELIVERY_ATTEMPT_LIMIT)
      .openapi({ param: { name: "limit", in: "query" } }),
  }),
  attemptListResponse: z.object({ attempts: z.array(deliveryAttempt) }),
} as const;

export type DeliveryModel = {
  [K in keyof typeof DeliveryModel]: z.infer<(typeof DeliveryModel)[K]>;
};

export function serializeDeliveryAttempt(attempt: DeliveryAttemptRecord) {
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
