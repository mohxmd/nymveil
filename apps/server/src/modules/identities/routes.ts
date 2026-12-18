import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import { createUserRateLimitMiddleware, type RateLimiter } from "../../middleware";
import {
  CreateIdentityBody,
  IdentityIdParams,
  IdentityListResponseSchema,
  IdentityResponseSchema,
  UpdateIdentityBody,
} from "./model";

export function createIdentityRoute(identityCreationRateLimiter?: RateLimiter) {
  const middleware = identityCreationRateLimiter
    ? [createUserRateLimitMiddleware(identityCreationRateLimiter, "identity:create")]
    : [];

  return createRoute({
    method: "post",
    path: "/",
    tags: ["Identities"],
    summary: "Create a new email identity",
    middleware,
    request: {
      body: { content: { "application/json": { schema: CreateIdentityBody } }, required: true },
    },
    responses: {
      201: {
        description: "Created identity",
        content: { "application/json": { schema: IdentityResponseSchema } },
      },
      ...errorResponses(400, 401, 404, 409, 429),
    },
  });
}

export const listIdentitiesRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Identities"],
  summary: "List user identities",
  responses: {
    200: {
      description: "Owned email identities",
      content: { "application/json": { schema: IdentityListResponseSchema } },
    },
    ...errorResponses(401),
  },
});

export const getIdentityRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Identities"],
  summary: "Get an identity by ID",
  request: { params: IdentityIdParams },
  responses: {
    200: {
      description: "Identity details",
      content: { "application/json": { schema: IdentityResponseSchema } },
    },
    ...errorResponses(400, 401, 404),
  },
});

export const updateIdentityRoute = createRoute({
  method: "patch",
  path: "/{id}",
  tags: ["Identities"],
  summary: "Update identity label or expiration",
  request: {
    params: IdentityIdParams,
    body: { content: { "application/json": { schema: UpdateIdentityBody } }, required: true },
  },
  responses: {
    200: {
      description: "Updated identity",
      content: { "application/json": { schema: IdentityResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409),
  },
});

export const torchIdentityRoute = createRoute({
  method: "post",
  path: "/{id}/torch",
  tags: ["Identities"],
  summary: "Permanently torch an identity",
  request: { params: IdentityIdParams },
  responses: {
    200: {
      description: "Torched identity",
      content: { "application/json": { schema: IdentityResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409),
  },
});
