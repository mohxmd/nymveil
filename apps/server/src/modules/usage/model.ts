import { z } from "@hono/zod-openapi";

const counter = z.object({
  used: z.number().int(),
  limit: z.number().int().nullable().openapi({ description: "Null means unlimited." }),
});

export const UsageModel = {
  usageResponse: z
    .object({
      sharedIdentities: counter.openapi({
        description: "Active identities on shared domains you do not own.",
      }),
      sharedInboundToday: counter.openapi({
        description: "Mail received on shared domains today (UTC). Over the limit, mail bounces.",
      }),
      sharedMaxRetentionHours: z.number().int().nullable(),
    })
    .openapi("Usage"),
} as const;
