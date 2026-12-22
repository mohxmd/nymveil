import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonContent } from "#lib/openapi";

import { UsageModel } from "./model";

export const getUsageRoute = createRoute({
  method: "get",
  path: "/me/usage",
  tags: ["Account"],
  summary: "Shared-domain usage and limits",
  responses: {
    200: jsonContent(UsageModel.usageResponse, "Current usage"),
    ...errorResponses(401),
  },
});
