import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonBody, jsonContent } from "#lib/openapi";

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
  request: { params: DomainModel.idParam },
  responses: {
    200: jsonContent(DomainModel.domainResponse, "Verified domain"),
    ...errorResponses(400, 401, 404, 409, 503),
  },
});

export const connectDomainRoute = createRoute({
  method: "post",
  path: "/{domainId}/cloudflare",
  tags: ["Domains"],
  summary: "Verify a domain and receive its mail, with a Cloudflare token",
  description: "For a domain in the Cloudflare account that runs Nymveil.",
  request: { params: DomainModel.idParam, body: jsonBody(DomainModel.connectBody) },
  responses: {
    200: jsonContent(DomainModel.connectResponse, "Connected, or the rule that is in the way"),
    ...errorResponses(400, 401, 403, 404, 409, 503),
  },
});

export const deleteDomainRoute = createRoute({
  method: "delete",
  path: "/{domainId}",
  tags: ["Domains"],
  summary: "Delete a domain, its identities, and their mail",
  request: { params: DomainModel.idParam },
  responses: {
    200: jsonContent(DomainModel.okResponse, "Domain deleted"),
    ...errorResponses(400, 401, 403, 404, 409),
  },
});

export const createForwardingKeyRoute = createRoute({
  method: "post",
  path: "/{domainId}/forwarding-key",
  tags: ["Domains"],
  summary: "Create or replace the key that delivers a domain's mail",
  description:
    "For a Worker in the Cloudflare account that has the domain. An earlier key stops working at once.",
  request: { params: DomainModel.idParam },
  responses: {
    201: jsonContent(DomainModel.forwardingKeyResponse, "The new key"),
    ...errorResponses(400, 401, 403, 404, 409),
  },
});

export const deleteForwardingKeyRoute = createRoute({
  method: "delete",
  path: "/{domainId}/forwarding-key",
  tags: ["Domains"],
  summary: "Remove a domain's forwarding key",
  request: { params: DomainModel.idParam },
  responses: {
    200: jsonContent(DomainModel.okResponse, "Key removed"),
    ...errorResponses(400, 401, 403, 404),
  },
});
