import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import {
  CreateDestinationBody,
  DestinationListResponseSchema,
  DestinationParams,
  DestinationResponseSchema,
  IdentityDestinationListResponseSchema,
  IdentityDestinationParams,
  IdentityRouteParams,
  OkResponseSchema,
  UpdateDestinationBody,
} from "./model";

export const listDestinationsRoute = createRoute({
  method: "get",
  path: "/destinations",
  tags: ["Destinations"],
  summary: "List user destinations",
  responses: {
    200: {
      description: "Owned destinations",
      content: { "application/json": { schema: DestinationListResponseSchema } },
    },
    ...errorResponses(401),
  },
});

export const createDestinationRoute = createRoute({
  method: "post",
  path: "/destinations",
  tags: ["Destinations"],
  summary: "Create a delivery destination",
  request: {
    body: { content: { "application/json": { schema: CreateDestinationBody } }, required: true },
  },
  responses: {
    201: {
      description: "Created destination",
      content: { "application/json": { schema: DestinationResponseSchema } },
    },
    ...errorResponses(400, 401, 503),
  },
});

export const updateDestinationRoute = createRoute({
  method: "patch",
  path: "/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Update a destination",
  request: {
    params: DestinationParams,
    body: { content: { "application/json": { schema: UpdateDestinationBody } }, required: true },
  },
  responses: {
    200: {
      description: "Updated destination",
      content: { "application/json": { schema: DestinationResponseSchema } },
    },
    ...errorResponses(400, 401, 404),
  },
});

export const deleteDestinationRoute = createRoute({
  method: "delete",
  path: "/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Delete a destination",
  request: { params: DestinationParams },
  responses: {
    200: {
      description: "Destination deleted",
      content: { "application/json": { schema: OkResponseSchema } },
    },
    ...errorResponses(400, 401, 404),
  },
});

export const listIdentityDestinationsRoute = createRoute({
  method: "get",
  path: "/identities/{identityId}/destinations",
  tags: ["Destinations"],
  summary: "List destinations with selection state for an identity",
  request: { params: IdentityDestinationParams },
  responses: {
    200: {
      description: "Identity destination selections",
      content: { "application/json": { schema: IdentityDestinationListResponseSchema } },
    },
    ...errorResponses(400, 401, 404),
  },
});

export const attachDestinationRoute = createRoute({
  method: "put",
  path: "/identities/{identityId}/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Attach a destination to an active identity",
  request: { params: IdentityRouteParams },
  responses: {
    200: {
      description: "Destination attached",
      content: { "application/json": { schema: OkResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409),
  },
});

export const detachDestinationRoute = createRoute({
  method: "delete",
  path: "/identities/{identityId}/destinations/{destinationId}",
  tags: ["Destinations"],
  summary: "Detach a destination from an active identity",
  request: { params: IdentityRouteParams },
  responses: {
    200: {
      description: "Destination detached",
      content: { "application/json": { schema: OkResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409),
  },
});
