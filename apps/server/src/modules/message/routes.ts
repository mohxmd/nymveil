import { createRoute } from "@hono/zod-openapi";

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
