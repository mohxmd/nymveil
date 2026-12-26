import { z } from "@hono/zod-openapi";

import { verificationRecordName } from "#lib/dns";
import { domainStatuses } from "@nymveil/core";

import type { ListedDomain } from "./service";

const timestamp = z.iso.datetime({ offset: true });

const domain = z
  .object({
    id: z.string(),
    userId: z.string().nullable().openapi({
      description: "The owner. Null for a shared domain someone else owns.",
    }),
    hostname: z.string(),
    shared: z.boolean().openapi({
      description: "Anyone can create identities on it, within the shared limits.",
    }),
    status: z.enum(domainStatuses),
    verifiedAt: timestamp.nullable(),
    hasForwardingKey: z.boolean().openapi({
      description: "A Worker in another Cloudflare account can deliver its mail.",
    }),
    lastMailAt: timestamp.nullable().openapi({
      description:
        "When mail for any address on it last arrived. Always null on a domain someone else owns.",
    }),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .openapi("Domain");

const verificationRecord = z
  .object({
    type: z.literal("TXT"),
    name: z.string(),
    value: z.string(),
  })
  .openapi("DomainVerificationRecord");

export const DomainModel = {
  idParam: z.object({
    domainId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .openapi({ param: { name: "domainId", in: "path" } }),
  }),
  createBody: z.object({
    hostname: z.string().trim().min(1).max(253),
  }),
  domainResponse: z.object({ domain }),
  domainListResponse: z.object({ domains: z.array(domain) }),
  okResponse: z.object({ ok: z.literal(true) }),
  provisioningResponse: z.object({ domain, verification: verificationRecord }),
  forwardingKeyResponse: z.object({
    forwardingKey: z.string().openapi({ description: "Shown only once." }),
  }),
} as const;

export type DomainModel = {
  [K in keyof typeof DomainModel]: z.infer<(typeof DomainModel)[K]>;
};

/** A shared domain the viewer does not own shows no details about the owner or their setup. */
export function serializeDomain(record: ListedDomain, viewerId: string) {
  const owned = record.userId === viewerId;
  return {
    id: record.id,
    userId: owned ? record.userId : null,
    hostname: record.hostname,
    shared: record.shared,
    status: record.status,
    verifiedAt: record.verifiedAt?.toISOString() ?? null,
    hasForwardingKey: owned && record.hasForwardingKey,
    lastMailAt: (owned && record.lastMailAt?.toISOString()) || null,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export function serializeVerificationRecord(hostname: string, token: string) {
  return {
    type: "TXT" as const,
    name: verificationRecordName(hostname),
    value: token,
  };
}
