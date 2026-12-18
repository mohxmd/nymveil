import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import { DeliveryAttemptListResponseSchema, DeliveryAttemptQuery } from "./model";

export const listDeliveryAttemptsRoute = createRoute({
  method: "get",
  path: "/delivery-attempts",
  tags: ["Deliveries"],
  summary: "List recent delivery attempts",
  request: { query: DeliveryAttemptQuery },
  responses: {
    200: {
      description: "Privacy-safe delivery attempt metadata",
      content: { "application/json": { schema: DeliveryAttemptListResponseSchema } },
    },
    ...errorResponses(400, 401),
  },
});
