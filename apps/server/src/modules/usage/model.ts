import { z } from "@hono/zod-openapi";

const counter = z.object({
  used: z.number().int(),
  limit: z.number().int().nullable().openapi({ description: "Null means unlimited." }),
});

export const UsageModel = {
  usageResponse: z
    .object({
      inboundToday: counter.openapi({
        description:
          "Mail received today (UTC), counted only while there is a limit. Over it, mail bounces.",
      }),
      storageBytes: counter.openapi({
        description: "Size of all stored mail. Mail that doesn't fit bounces.",
      }),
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
