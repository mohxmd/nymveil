import { z } from "@hono/zod-openapi";

import { sendingPauseReasons } from "@nymveil/core";

const timestamp = z.iso.datetime({ offset: true });

const account = z
  .object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    addressCount: z.number().int(),
    blockedAt: timestamp.nullable(),
    sendingPausedReason: z.enum(sendingPauseReasons).nullable(),
    createdAt: timestamp,
  })
  .openapi("Account");

export const OperatorModel = {
  listQuery: z.object({
    q: z.string().trim().max(320).optional().openapi({
      description: "Part of an account's email, or a whole address or domain on Nymveil.",
    }),
  }),
  idParam: z.object({
    userId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .openapi({ param: { name: "userId", in: "path" } }),
  }),
  accountListResponse: z.object({ accounts: z.array(account) }),
  setupStatusResponse: z.object({ needsOperator: z.boolean() }),
  becomeOperatorBody: z.object({ setupCode: z.string().trim().min(1).max(200) }),
  okResponse: z.object({ ok: z.literal(true) }),
} as const;
