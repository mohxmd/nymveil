import { z } from "@hono/zod-openapi";
import { identityStatuses, MAX_LABEL_LENGTH, type IdentityRecord } from "@nymveil/core";

export const IdentitySchema = z
  .object({
    id: z.string(),
    userId: z.string(),
    domainId: z.string(),
    localPart: z.string(),
    address: z.string(),
    label: z.string(),
    status: z.enum(identityStatuses),
    expiresAt: z.iso.datetime({ offset: true }).nullable(),
    torchedAt: z.iso.datetime({ offset: true }).nullable(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  })
  .openapi("Identity");

export const IdentityIdParams = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "id", in: "path" } }),
});

export const CreateIdentityBody = z.object({
  domainId: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(MAX_LABEL_LENGTH),
  expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
});

export const UpdateIdentityBody = z
  .object({
    label: z.string().trim().min(1).max(MAX_LABEL_LENGTH).optional(),
    expiresAt: z.iso.datetime({ offset: true }).nullable().optional(),
  })
  .refine((input) => input.label !== undefined || input.expiresAt !== undefined, {
    message: "At least one identity field is required.",
  });

export const IdentityResponseSchema = z.object({ identity: IdentitySchema });
export const IdentityListResponseSchema = z.object({ identities: z.array(IdentitySchema) });

export type CreateIdentityBodyInput = z.infer<typeof CreateIdentityBody>;
export type UpdateIdentityBodyInput = z.infer<typeof UpdateIdentityBody>;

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
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}
