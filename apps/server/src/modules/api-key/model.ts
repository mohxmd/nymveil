import { z } from "@hono/zod-openapi";

import { apiKeyScopes, MAX_LABEL_LENGTH, type ApiKeyRecord } from "@nymveil/core";

export const MAX_API_KEY_EXPIRY_DAYS = 365;

const timestamp = z.iso.datetime({ offset: true });

const apiKey = z
  .object({
    id: z.string(),
    name: z.string(),
    start: z
      .string()
      .openapi({ description: "The first characters of the key, for telling keys apart." }),
    scope: z.enum(apiKeyScopes),
    expiresAt: timestamp.nullable(),
    lastUsedAt: timestamp.nullable(),
    createdAt: timestamp,
  })
  .openapi("ApiKey");

export const ApiKeyModel = {
  idParam: z.object({
    apiKeyId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .openapi({ param: { name: "apiKeyId", in: "path" } }),
  }),
  createBody: z.object({
    name: z.string().trim().min(1).max(MAX_LABEL_LENGTH),
    scope: z.enum(apiKeyScopes).default("own").openapi({
      description:
        "`own` (default): only identities this key creates, and their mail. `all`: everything except API keys.",
    }),
    expiresInDays: z
      .number()
      .int()
      .min(1)
      .max(MAX_API_KEY_EXPIRY_DAYS)
      .nullable()
      .default(null)
      .openapi({ description: "Omit or `null` for a key that never expires." }),
  }),
  apiKeyListResponse: z.object({ apiKeys: z.array(apiKey) }),
  createdResponse: z.object({
    apiKey,
    key: z.string().openapi({ description: "The full key. Shown only in this response." }),
  }),
  okResponse: z.object({ ok: z.literal(true) }),
} as const;

export type ApiKeyModel = {
  [K in keyof typeof ApiKeyModel]: z.infer<(typeof ApiKeyModel)[K]>;
};

export function serializeApiKey(record: ApiKeyRecord) {
  return {
    id: record.id,
    name: record.name,
    start: record.start,
    scope: record.scope,
    expiresAt: record.expiresAt?.toISOString() ?? null,
    lastUsedAt: record.lastUsedAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
  };
}
