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

const label = z.string().trim().min(1).max(MAX_LABEL_LENGTH);
const targetRef = z.string().trim().min(1).max(MAX_DESTINATION_TARGET_LENGTH);

const destination = z
  .object({
    id: z.string(),
    provider: z.string().min(1),
    label: z.string(),
    enabled: z.boolean(),
    available: z.boolean(),
  })
  .openapi("Destination");

const destinationIdParam = z.object({
  destinationId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "destinationId", in: "path" } }),
});

const identityIdParam = z.object({
  identityId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "identityId", in: "path" } }),
});

export const DestinationModel = {
  idParam: destinationIdParam,
  identityIdParam,
  identityDestinationParam: identityIdParam.extend(destinationIdParam.shape),
  createBody: z.discriminatedUnion("provider", [
    z.object({
      provider: z.literal("dashboard"),
      label,
      targetRef: z.null().optional(),
      config: z.object({}),
    }),
    z.object({
      provider: z.literal("discord"),
      label,
      targetRef,
      config: discordDestinationConfiguration,
    }),
    z.object({
      provider: z.literal("telegram"),
      label,
      targetRef,
      config: telegramDestinationConfiguration,
    }),
  ]),
  updateBody: z
    .object({
      enabled: z.boolean().optional(),
      label: label.optional(),
      targetRef: targetRef.nullable().optional(),
    })
    .refine(
      (input) =>
        input.enabled !== undefined || input.label !== undefined || input.targetRef !== undefined,
      { message: "At least one destination field is required." },
    ),
  destinationResponse: z.object({ destination }),
  destinationListResponse: z.object({ destinations: z.array(destination) }),
  identityDestinationListResponse: z.object({
    destinations: z.array(destination.extend({ selected: z.boolean() })),
  }),
  okResponse: z.object({ ok: z.literal(true) }),
} as const;

export type DestinationModel = {
  [K in keyof typeof DestinationModel]: z.infer<(typeof DestinationModel)[K]>;
};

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
