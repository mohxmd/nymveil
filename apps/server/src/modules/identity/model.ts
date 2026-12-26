import { z } from "@hono/zod-openapi";

import {
  identityStatuses,
  MAX_LABEL_LENGTH,
  MAX_LOCAL_PART_LENGTH,
  MAX_MESSAGE_RETENTION_HOURS,
  type IdentityRecord,
} from "@nymveil/core";

const timestamp = z.iso.datetime({ offset: true });
const label = z.string().trim().min(1).max(MAX_LABEL_LENGTH);
const messageRetentionHours = z.number().int().min(1).max(MAX_MESSAGE_RETENTION_HOURS).openapi({
  description: "Hours received mail is kept. Defaults to 24 for API keys, 720 otherwise.",
});

const createExpiresAt = timestamp.nullable().optional().openapi({
  description:
    "When the address stops receiving mail; `null` keeps it until torched. Defaults to 24 hours from now for API keys, `null` otherwise.",
});

const identity = z
  .object({
    id: z.string(),
    userId: z.string(),
    domainId: z.string(),
    localPart: z.string(),
    address: z.string(),
    label: z.string(),
    status: z.enum(identityStatuses),
    expiresAt: timestamp.nullable(),
    torchedAt: timestamp.nullable(),
    messageRetentionHours: z.number().int(),
    createdByName: z.string().nullable().openapi({
      description: "Name of the API key or connected app that created it; `null` for people.",
    }),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .openapi("Identity");

export const IdentityModel = {
  idParam: z.object({
    id: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .openapi({ param: { name: "id", in: "path" } }),
  }),
  createBody: z.object({
    domainId: z.string().trim().min(1).max(128),
    label,
    name: z.string().trim().min(1).max(MAX_LOCAL_PART_LENGTH).optional().openapi({
      description:
        "The part before the @: letters, numbers, dots, hyphens and underscores. Random when left out, which is harder to guess.",
      example: "hello",
    }),
    expiresAt: createExpiresAt,
    messageRetentionHours: messageRetentionHours.optional(),
  }),
  updateBody: z
    .object({
      label: label.optional(),
      expiresAt: timestamp.nullable().optional(),
      messageRetentionHours: messageRetentionHours.optional(),
    })
    .refine((input) => Object.values(input).some((value) => value !== undefined), {
      message: "At least one identity field is required.",
    }),
  identityResponse: z.object({ identity }),
  identityListResponse: z.object({ identities: z.array(identity) }),
} as const;

export type IdentityModel = {
  [K in keyof typeof IdentityModel]: z.infer<(typeof IdentityModel)[K]>;
};

export function serializeIdentity(record: IdentityRecord) {
  return {
    id: record.id,
    userId: record.userId,
    domainId: record.domainId,
    localPart: record.localPart,
    address: record.address,
    label: record.label,
    status: record.status,
    expiresAt: record.expiresAt?.toISOString() ?? null,
    torchedAt: record.torchedAt?.toISOString() ?? null,
    messageRetentionHours: record.messageRetentionHours,
    createdByName: record.createdByName,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
