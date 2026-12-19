import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import { jsonBody, jsonContent } from "../../lib/openapi";
import { DomainModel } from "./model";

export const createDomainRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Domains"],
  summary: "Register a custom domain for verification",
  request: {
    body: jsonBody(DomainModel.createBody),
  },
  responses: {
    201: jsonContent(DomainModel.provisioningResponse, "Pending domain and DNS TXT challenge"),
    ...errorResponses(400, 401, 409),
  },
});

export const listDomainsRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Domains"],
  summary: "List user domains",
  responses: {
    200: jsonContent(DomainModel.domainListResponse, "Owned domains"),
    ...errorResponses(401),
  },
});

export const rotateTokenRoute = createRoute({
  method: "post",
  path: "/{domainId}/verification-token",
  tags: ["Domains"],
  summary: "Rotate DNS verification token",
  request: { params: DomainModel.idParam },
  responses: {
    200: jsonContent(DomainModel.provisioningResponse, "Updated DNS TXT challenge"),
    ...errorResponses(400, 401, 404, 409),
  },
});

export const verifyDomainRoute = createRoute({
  method: "post",
  path: "/{domainId}/verify",
  tags: ["Domains"],
  summary: "Verify DNS TXT ownership record",
  request: {
    params: DomainModel.idParam,
    body: jsonBody(DomainModel.verifyBody),
  },
  responses: {
    200: jsonContent(DomainModel.domainResponse, "Verified domain"),
    ...errorResponses(400, 401, 404, 409, 503),
  },
});
