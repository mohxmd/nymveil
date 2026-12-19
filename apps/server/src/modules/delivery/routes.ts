import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import { jsonContent } from "../../lib/openapi";
import { DeliveryModel } from "./model";

export const listDeliveryAttemptsRoute = createRoute({
  method: "get",
  path: "/delivery-attempts",
  tags: ["Deliveries"],
  summary: "List recent delivery attempts",
  request: { query: DeliveryModel.listQuery },
  responses: {
    200: jsonContent(DeliveryModel.attemptListResponse, "Privacy-safe delivery attempt metadata"),
    ...errorResponses(400, 401),
  },
});
