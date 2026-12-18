import { z } from "@hono/zod-openapi";
import { domainStatuses, type DomainRecord } from "@nymveil/core";

import { verificationRecordName } from "../../lib/dns";

export const DomainSchema = z
  .object({
    id: z.string(),
    userId: z.string(),
    hostname: z.string(),
    status: z.enum(domainStatuses),
    verifiedAt: z.iso.datetime({ offset: true }).nullable(),
    createdAt: z.iso.datetime({ offset: true }),
    updatedAt: z.iso.datetime({ offset: true }),
  })
  .openapi("Domain");

export const VerificationRecordSchema = z
  .object({
    type: z.literal("TXT"),
    name: z.string(),
    value: z.string(),
  })
  .openapi("DomainVerificationRecord");

export const DomainParams = z.object({
  domainId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "domainId", in: "path" } }),
});

export const CreateDomainBody = z.object({
  hostname: z.string().trim().min(1).max(253),
});

export const VerifyDomainBody = z.object({
  verificationToken: z.string().trim().min(16).max(512),
});

export const DomainResponseSchema = z.object({ domain: DomainSchema });
export const DomainListResponseSchema = z.object({ domains: z.array(DomainSchema) });
export const DomainProvisioningResponseSchema = z.object({
  domain: DomainSchema,
  verification: VerificationRecordSchema,
});

export function serializeDomain(record: DomainRecord) {
  return {
    id: record.id,
    userId: record.userId,
    hostname: record.hostname,
    status: record.status,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function verificationRecord(hostname: string, token: string) {
  return {
    type: "TXT" as const,
    name: verificationRecordName(hostname),
    value: token,
  };
}
