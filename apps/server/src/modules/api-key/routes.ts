import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonBody, jsonContent } from "#lib/openapi";

import { ApiKeyModel } from "./model";

export const listApiKeysRoute = createRoute({
  method: "get",
  path: "/api-keys",
  tags: ["API keys"],
  summary: "List API keys",
  responses: {
    200: jsonContent(ApiKeyModel.apiKeyListResponse, "Owned API keys, without the keys themselves"),
    ...errorResponses(401, 403),
  },
});

export const createApiKeyRoute = createRoute({
  method: "post",
  path: "/api-keys",
  tags: ["API keys"],
  summary: "Create an API key",
  request: { body: jsonBody(ApiKeyModel.createBody) },
  responses: {
    201: jsonContent(ApiKeyModel.createdResponse, "The new key, shown once"),
    ...errorResponses(400, 401, 403, 409),
  },
});

export const deleteApiKeyRoute = createRoute({
  method: "delete",
  path: "/api-keys/{apiKeyId}",
  tags: ["API keys"],
  summary: "Revoke an API key",
  request: { params: ApiKeyModel.idParam },
  responses: {
    200: jsonContent(ApiKeyModel.okResponse, "API key revoked"),
    ...errorResponses(401, 403, 404),
  },
});
