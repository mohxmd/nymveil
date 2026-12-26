import { z } from "@hono/zod-openapi";

import { deliveryProblems, messageDirections, type MessageRecord } from "@nymveil/core";

export const DEFAULT_MESSAGE_LIMIT = 50;
export const MAX_MESSAGE_LIMIT = 100;
const MAX_SEARCH_LENGTH = 100;
export const MAX_REPLY_LENGTH = 20_000;

const timestamp = z.iso.datetime({ offset: true });

const messageIdParam = z.object({
  messageId: z
    .string()
    .trim()
    .min(1)
    .max(128)
    .openapi({ param: { name: "messageId", in: "path" } }),
});

const messageSummary = z
  .object({
    id: z.string(),
    identityId: z.string(),
    direction: z.enum(messageDirections),
    from: z.string(),
    to: z.array(z.string()),
    subject: z.string().nullable(),
    preview: z.string().nullable(),
    sizeBytes: z.number().int(),
    attachmentCount: z.number().int(),
    sentAt: timestamp.nullable().openapi({
      description: "`null` on an `outbound` message means it isn't known whether it was sent.",
    }),
    deliveryProblem: z.enum(deliveryProblems).nullable().openapi({
      description: "What went wrong after an `outbound` message was sent.",
    }),
    readAt: timestamp.nullable(),
    createdAt: timestamp,
    expiresAt: timestamp,
  })
  .openapi("MessageSummary");

const message = messageSummary
  .extend({
    rfcMessageId: z.string().nullable(),
    inReplyTo: z.string().nullable(),
  })
  .openapi("Message");

const messageContent = z
  .object({
    text: z.string().nullable(),
    html: z.string().nullable().openapi({
      description:
        "Sanitized HTML. Render it in a sandboxed iframe with a CSP that blocks scripts and remote loads.",
    }),
    blockedRemoteContent: z.number().int().openapi({
      description: "Remote images and stylesheet URLs removed from the HTML.",
    }),
    verification: z
      .object({
        code: z.string().nullable(),
        links: z.array(z.string()),
      })
      .openapi({ description: "One-time code and verification links found in the message." }),
    attachments: z.array(
      z.object({
        index: z.number().int(),
        filename: z.string().nullable(),
        mimeType: z.string(),
        sizeBytes: z.number().int(),
        inline: z.boolean(),
      }),
    ),
  })
  .openapi("MessageContent");

export const MessageModel = {
  idParam: messageIdParam,
  attachmentParam: messageIdParam.extend({
    index: z.coerce
      .number()
      .int()
      .min(0)
      .max(999)
      .openapi({ param: { name: "index", in: "path" } }),
  }),
  listQuery: z.object({
    identityId: z
      .string()
      .trim()
      .min(1)
      .max(128)
      .optional()
      .openapi({ param: { name: "identityId", in: "query" } }),
    direction: z
      .enum(messageDirections)
      .default("inbound")
      .openapi({
        param: { name: "direction", in: "query" },
        description: "`outbound` returns sent mail.",
      }),
    unread: z
      .enum(["true", "false"])
      .optional()
      .transform((value) => value === "true")
      .openapi({
        param: { name: "unread", in: "query" },
        description: "`true` returns only unread messages.",
      }),
    q: z
      .string()
      .trim()
      .max(MAX_SEARCH_LENGTH)
      .optional()
      .openapi({
        param: { name: "q", in: "query" },
        description:
          'Returns messages whose sender, subject, and preview contain every word. Bodies are encrypted and not searched. Filters: `from:`, `to:`, `subject:`, `is:read`, `is:unread`, `has:attachment`, `after:2026-12-01` and `before:2026-12-24` (UTC). Quote phrases: `subject:"your order"`.',
      }),
    cursor: z
      .string()
      .max(512)
      .optional()
      .openapi({ param: { name: "cursor", in: "query" } }),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(MAX_MESSAGE_LIMIT)
      .default(DEFAULT_MESSAGE_LIMIT)
      .openapi({ param: { name: "limit", in: "query" } }),
  }),
  updateBody: z.object({ read: z.boolean() }),
  replyBody: z.object({
    id: z.uuid().openapi({ description: "New for each reply. The same id is sent only once." }),
    text: z.string().trim().min(1).max(MAX_REPLY_LENGTH),
  }),
  listResponse: z.object({
    messages: z.array(messageSummary),
    nextCursor: z.string().nullable(),
    unreadCount: z.number().int().openapi({
      description: "All unread messages, or those of `identityId` when it is set.",
    }),
  }),
  messageResponse: z.object({ message }),
  htmlWithImagesResponse: messageContent.pick({ html: true, blockedRemoteContent: true }),
  messageWithContentResponse: z.object({
    message,
    content: messageContent,
    replyTo: z.string().nullable().openapi({
      description: "Who a reply goes to. `null` when you can't reply.",
    }),
  }),
  okResponse: z.object({ ok: z.literal(true) }),
} as const;

export type MessageModel = {
  [K in keyof typeof MessageModel]: z.infer<(typeof MessageModel)[K]>;
};

export function serializeMessageSummary(record: MessageRecord) {
  return {
    id: record.id,
    identityId: record.identityId,
    direction: record.direction,
    from: record.fromAddress,
    to: record.toAddresses,
    subject: record.subject,
    preview: record.preview,
    sizeBytes: record.sizeBytes,
    attachmentCount: record.attachmentCount,
    sentAt: record.sentAt?.toISOString() ?? null,
    deliveryProblem: record.deliveryProblem,
    readAt: record.readAt?.toISOString() ?? null,
    createdAt: record.createdAt.toISOString(),
    expiresAt: record.expiresAt.toISOString(),
  };
}

export function serializeMessage(record: MessageRecord) {
  return {
    ...serializeMessageSummary(record),
    rfcMessageId: record.rfcMessageId,
    inReplyTo: record.inReplyTo,
  };
}
