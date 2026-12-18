import { z } from "@hono/zod-openapi";
import {
  MAX_DESTINATION_TARGET_LENGTH,
  MAX_LABEL_LENGTH,
  type DestinationProvider,
} from "@nymveil/core";

import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
} from "./provider-config";

export const DestinationSchema = z
  .object({
    id: z.string(),
    provider: z.string().min(1),
    label: z.string(),
    enabled: z.boolean(),
    available: z.boolean(),
  })
  .openapi("Destination");

const destinationLabel = z.string().trim().min(1).max(MAX_LABEL_LENGTH);
const targetRef = z.string().trim().min(1).max(MAX_DESTINATION_TARGET_LENGTH);

export const DestinationParams = z.object({
  destinationId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "destinationId", in: "path" } }),
});

export const IdentityDestinationParams = z.object({
  identityId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "identityId", in: "path" } }),
});

export const IdentityRouteParams = IdentityDestinationParams.merge(DestinationParams);

export const CreateDestinationBody = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("dashboard"),
    label: destinationLabel,
    targetRef: z.null().optional(),
    config: z.object({}),
  }),
  z.object({
    provider: z.literal("discord"),
    label: destinationLabel,
    targetRef,
    config: discordDestinationConfiguration,
  }),
  z.object({
    provider: z.literal("telegram"),
    label: destinationLabel,
    targetRef,
    config: telegramDestinationConfiguration,
  }),
]);

export const UpdateDestinationBody = z
  .object({
    enabled: z.boolean().optional(),
    label: destinationLabel.optional(),
    targetRef: targetRef.nullable().optional(),
  })
  .refine(
    (input) =>
      input.enabled !== undefined || input.label !== undefined || input.targetRef !== undefined,
    { message: "At least one destination field is required." },
  );

export const DestinationResponseSchema = z.object({ destination: DestinationSchema });
export const DestinationListResponseSchema = z.object({
  destinations: z.array(DestinationSchema),
});
export const IdentityDestinationListResponseSchema = z.object({
  destinations: z.array(DestinationSchema.extend({ selected: z.boolean() })),
});
export const OkResponseSchema = z.object({ ok: z.literal(true) });

export type CreateDestinationBodyInput = z.infer<typeof CreateDestinationBody>;
export type UpdateDestinationBodyInput = z.infer<typeof UpdateDestinationBody>;

export function serializeDestination(record: {
  id: string;
  provider: DestinationProvider;
  label: string;
  enabled: boolean;
  targetRef: string | null;
}) {
  return {
    id: record.id,
    provider: record.provider,
    label: record.label,
    enabled: record.enabled,
    // Non-dashboard destinations require a configured targetRef; the raw targetRef stays server-side.
    available: record.provider === "dashboard" || record.targetRef !== null,
  };
}
