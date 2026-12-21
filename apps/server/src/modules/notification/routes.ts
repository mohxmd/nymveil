import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonContent } from "#lib/openapi";

import { NotificationModel } from "./model";

export const listNotificationAttemptsRoute = createRoute({
  method: "get",
  path: "/notification-attempts",
  tags: ["Notifications"],
  summary: "List recent notification attempts",
  request: { query: NotificationModel.listQuery },
  responses: {
    200: jsonContent(
      NotificationModel.attemptListResponse,
      "Privacy-safe notification attempt metadata",
    ),
    ...errorResponses(400, 401),
  },
});
