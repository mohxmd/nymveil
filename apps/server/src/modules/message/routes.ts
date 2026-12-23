import { createRoute, z } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonBody, jsonContent } from "#lib/openapi";

import { MessageModel } from "./model";

export const listMessagesRoute = createRoute({
  method: "get",
  path: "/messages",
  tags: ["Messages"],
  summary: "List inbox messages, newest first",
  request: { query: MessageModel.listQuery },
  responses: {
    200: jsonContent(MessageModel.listResponse, "A page of message metadata"),
    ...errorResponses(400, 401),
  },
});

export const getMessageRoute = createRoute({
  method: "get",
  path: "/messages/{messageId}",
  tags: ["Messages"],
  summary: "Get a message with its text, sanitized HTML, and attachment list",
  request: { params: MessageModel.idParam },
  responses: {
    200: jsonContent(MessageModel.messageWithContentResponse, "Message and content"),
    ...errorResponses(401, 404, 503),
  },
});

export const loadRemoteImagesRoute = createRoute({
  method: "post",
  path: "/messages/{messageId}/remote-images",
  tags: ["Messages"],
  summary: "Get a message's HTML with its remote images embedded",
  description:
    "The server downloads the images, so the sender learns that the message was opened but not the reader's IP address. Images that fail or are too large stay blocked.",
  request: { params: MessageModel.idParam },
  responses: {
    200: jsonContent(MessageModel.htmlWithImagesResponse, "Sanitized HTML with images"),
    ...errorResponses(401, 404, 429, 503),
  },
});

export const getAttachmentRoute = createRoute({
  method: "get",
  path: "/messages/{messageId}/attachments/{index}",
  tags: ["Messages"],
  summary: "Download an attachment",
  description:
    "Always served as an `application/octet-stream` download; the original type is in the message's attachment list.",
  request: { params: MessageModel.attachmentParam },
  responses: {
    200: {
      description: "The attachment's bytes",
      content: { "application/octet-stream": { schema: z.string().openapi({ format: "binary" }) } },
    },
    ...errorResponses(401, 404, 503),
  },
});

export const updateMessageRoute = createRoute({
  method: "patch",
  path: "/messages/{messageId}",
  tags: ["Messages"],
  summary: "Mark a message read or unread",
  request: { params: MessageModel.idParam, body: jsonBody(MessageModel.updateBody) },
  responses: {
    200: jsonContent(MessageModel.messageResponse, "Updated message"),
    ...errorResponses(400, 401, 404),
  },
});

export const deleteMessageRoute = createRoute({
  method: "delete",
  path: "/messages/{messageId}",
  tags: ["Messages"],
  summary: "Delete a message and its stored content",
  request: { params: MessageModel.idParam },
  responses: {
    200: jsonContent(MessageModel.okResponse, "Message deleted"),
    ...errorResponses(401, 404),
  },
});
