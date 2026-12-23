import { z } from "@hono/zod-openapi";

import {
  MAX_DESTINATION_TARGET_LENGTH,
  MAX_LABEL_LENGTH,
  notificationFailureCodes,
  type DestinationProvider,
} from "@nymveil/core";

import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
  webhookDestinationInput,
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
    includeVerificationCode: z.boolean(),
  })
  .openapi("Destination");

const includeVerificationCode = z.boolean().openapi({
  description:
    "Put the message's one-time code in notifications. Off by default: the code then passes through the provider.",
});

const signingSecret = z.string().openapi({
  description:
    "Webhook signing secret (Standard Webhooks `whsec_` format). Shown only once; store it now.",
});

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
      provider: z.literal("discord"),
      label,
      targetRef,
      includeVerificationCode: includeVerificationCode.optional(),
      config: discordDestinationConfiguration,
    }),
    z.object({
      provider: z.literal("telegram"),
      label,
      targetRef,
      includeVerificationCode: includeVerificationCode.optional(),
      config: telegramDestinationConfiguration,
    }),
    z.object({
      provider: z.literal("webhook"),
      label,
      includeVerificationCode: includeVerificationCode.optional(),
      config: webhookDestinationInput,
    }),
  ]),
  updateBody: z
    .object({
      enabled: z.boolean().optional(),
      label: label.optional(),
      targetRef: targetRef.nullable().optional(),
      includeVerificationCode: includeVerificationCode.optional(),
    })
    .refine(
      (input) =>
        input.enabled !== undefined ||
        input.label !== undefined ||
        input.targetRef !== undefined ||
        input.includeVerificationCode !== undefined,
      { message: "At least one destination field is required." },
    ),
  destinationResponse: z.object({ destination }),
  createdDestinationResponse: z.object({
    destination,
    signingSecret: signingSecret.optional(),
  }),
  signingSecretResponse: z.object({ signingSecret }),
  testResponse: z.object({
    errorCode: z
      .enum(notificationFailureCodes)
      .nullable()
      .openapi({ description: "Why the test failed, or `null` when it was delivered." }),
  }),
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
  includeVerificationCode: boolean;
}) {
  return {
    id: record.id,
    provider: record.provider,
    label: record.label,
    enabled: record.enabled,
    // External destinations need a targetRef; the raw targetRef stays server-side.
    available: record.provider === "inbox" || record.targetRef !== null,
    includeVerificationCode: record.includeVerificationCode,
  };
}
