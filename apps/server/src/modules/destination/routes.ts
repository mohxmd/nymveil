import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonBody, jsonContent } from "#lib/openapi";

import { DestinationModel } from "./model";

export const listDestinationsRoute = createRoute({
  method: "get",
  path: "/destinations",
  tags: ["Destinations"],
  summary: "List user destinations",
  responses: {
    200: jsonContent(DestinationModel.destinationListResponse, "Owned destinations"),
    ...errorResponses(401),
  },
});

export const createDestinationRoute = createRoute({
  method: "post",
  path: "/destinations",
  tags: ["Destinations"],
  summary: "Create a delivery destination",
  request: {
    body: jsonBody(DestinationModel.createBody),
  },
  responses: {
    201: jsonContent(DestinationModel.createdDestinationResponse, "Created destination"),
    ...errorResponses(400, 401, 503),
  },
});

export const updateDestinationRoute = createRoute({
  method: "patch",
  path: "/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Update a destination",
  request: {
    params: DestinationModel.idParam,
    body: jsonBody(DestinationModel.updateBody),
  },
  responses: {
    200: jsonContent(DestinationModel.destinationResponse, "Updated destination"),
    ...errorResponses(400, 401, 404),
  },
});

export const rotateSigningSecretRoute = createRoute({
  method: "post",
  path: "/destinations/{destinationId}/signing-secret",
  tags: ["Destinations"],
  summary: "Rotate a webhook signing secret",
  request: { params: DestinationModel.idParam },
  responses: {
    200: jsonContent(DestinationModel.signingSecretResponse, "New signing secret"),
    ...errorResponses(400, 401, 404, 503),
  },
});

export const testDestinationRoute = createRoute({
  method: "post",
  path: "/destinations/{destinationId}/test",
  tags: ["Destinations"],
  summary: "Send a test notification",
  request: { params: DestinationModel.idParam },
  responses: {
    200: jsonContent(DestinationModel.testResponse, "Whether the test was delivered"),
    ...errorResponses(400, 401, 404, 429, 503),
  },
});

export const deleteDestinationRoute = createRoute({
  method: "delete",
  path: "/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Delete a destination",
  request: { params: DestinationModel.idParam },
  responses: {
    200: jsonContent(DestinationModel.okResponse, "Destination deleted"),
    ...errorResponses(400, 401, 404, 409),
  },
});

export const listIdentityDestinationsRoute = createRoute({
  method: "get",
  path: "/identities/{identityId}/destinations",
  tags: ["Destinations"],
  summary: "List destinations with selection state for an identity",
  request: { params: DestinationModel.identityIdParam },
  responses: {
    200: jsonContent(
      DestinationModel.identityDestinationListResponse,
      "Identity destination selections",
    ),
    ...errorResponses(400, 401, 404),
  },
});

export const attachDestinationRoute = createRoute({
  method: "put",
  path: "/identities/{identityId}/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Attach a destination to an active identity",
  request: { params: DestinationModel.identityDestinationParam },
  responses: {
    200: jsonContent(DestinationModel.okResponse, "Destination attached"),
    ...errorResponses(400, 401, 404, 409),
  },
});

export const detachDestinationRoute = createRoute({
  method: "delete",
  path: "/identities/{identityId}/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Detach a destination from an active identity",
  request: { params: DestinationModel.identityDestinationParam },
  responses: {
    200: jsonContent(DestinationModel.okResponse, "Destination detached"),
    ...errorResponses(400, 401, 404, 409),
  },
});
