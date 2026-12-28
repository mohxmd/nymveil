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
    connectedAt: timestamp.nullable().openapi({
      description: "When Nymveil set up the domain's mail in Cloudflare. Null if done by hand.",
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
  connectBody: z.object({
    // The message must not repeat the token.
    token: z
      .string()
      .trim()
      .regex(/^[\w-]{20,200}$/, "That doesn't look like a Cloudflare token.")
      .openapi({ description: "A Cloudflare API token. Used once and never stored." }),
    replaceRule: z.boolean().default(false).openapi({
      description: "Replace a catch-all rule that sends the domain's mail somewhere else.",
    }),
  }),
  connectResponse: z.object({
    connected: z.boolean(),
    existingRule: z
      .object({ action: z.string(), target: z.string().nullable() })
      .nullable()
      .openapi({ description: "The rule that has to be replaced. Null when connected." }),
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
    connectedAt: (owned && record.connectedAt?.toISOString()) || null,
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
