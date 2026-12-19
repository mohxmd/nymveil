import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import { jsonBody, jsonContent } from "../../lib/openapi";
import { createUserRateLimitMiddleware, type RateLimiter } from "../../middleware";
import { IdentityModel } from "./model";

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
      body: jsonBody(IdentityModel.createBody),
    },
    responses: {
      201: jsonContent(IdentityModel.identityResponse, "Created identity"),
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
    200: jsonContent(IdentityModel.identityListResponse, "Owned email identities"),
    ...errorResponses(401),
  },
});

export const getIdentityRoute = createRoute({
  method: "get",
  path: "/{id}",
  tags: ["Identities"],
  summary: "Get an identity by ID",
  request: { params: IdentityModel.idParam },
  responses: {
    200: jsonContent(IdentityModel.identityResponse, "Identity details"),
    ...errorResponses(400, 401, 404),
  },
});

export const updateIdentityRoute = createRoute({
  method: "patch",
  path: "/{id}",
  tags: ["Identities"],
  summary: "Update identity label or expiration",
  request: {
    params: IdentityModel.idParam,
    body: jsonBody(IdentityModel.updateBody),
  },
  responses: {
    200: jsonContent(IdentityModel.identityResponse, "Updated identity"),
    ...errorResponses(400, 401, 404, 409),
  },
});

export const torchIdentityRoute = createRoute({
  method: "post",
  path: "/{id}/torch",
  tags: ["Identities"],
  summary: "Permanently torch an identity",
  request: { params: IdentityModel.idParam },
  responses: {
    200: jsonContent(IdentityModel.identityResponse, "Torched identity"),
    ...errorResponses(400, 401, 404, 409),
  },
});
