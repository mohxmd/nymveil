import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonContent } from "#lib/openapi";

import { ConnectedAppModel } from "./model";

export const listConnectedAppsRoute = createRoute({
  method: "get",
  path: "/connected-apps",
  tags: ["Connected apps"],
  summary: "List apps connected over OAuth",
  responses: {
    200: jsonContent(ConnectedAppModel.listResponse, "Apps the user allowed"),
    ...errorResponses(401, 403),
  },
});

export const disconnectAppRoute = createRoute({
  method: "delete",
  path: "/connected-apps/{appId}",
  tags: ["Connected apps"],
  summary: "Disconnect an app",
  request: { params: ConnectedAppModel.idParam },
  responses: {
    200: jsonContent(ConnectedAppModel.okResponse, "App disconnected"),
    ...errorResponses(401, 403, 404),
  },
});
