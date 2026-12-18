import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "../../lib/errors";
import {
  CreateDomainBody,
  DomainListResponseSchema,
  DomainParams,
  DomainProvisioningResponseSchema,
  DomainResponseSchema,
  VerifyDomainBody,
} from "./model";

export const createDomainRoute = createRoute({
  method: "post",
  path: "/",
  tags: ["Domains"],
  summary: "Register a custom domain for verification",
  request: {
    body: { content: { "application/json": { schema: CreateDomainBody } }, required: true },
  },
  responses: {
    201: {
      description: "Pending domain and DNS TXT challenge",
      content: { "application/json": { schema: DomainProvisioningResponseSchema } },
    },
    ...errorResponses(400, 401, 409),
  },
});

export const listDomainsRoute = createRoute({
  method: "get",
  path: "/",
  tags: ["Domains"],
  summary: "List user domains",
  responses: {
    200: {
      description: "Owned domains",
      content: { "application/json": { schema: DomainListResponseSchema } },
    },
    ...errorResponses(401),
  },
});

export const rotateTokenRoute = createRoute({
  method: "post",
  path: "/{domainId}/verification-token",
  tags: ["Domains"],
  summary: "Rotate DNS verification token",
  request: { params: DomainParams },
  responses: {
    200: {
      description: "Updated DNS TXT challenge",
      content: { "application/json": { schema: DomainProvisioningResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409),
  },
});

export const verifyDomainRoute = createRoute({
  method: "post",
  path: "/{domainId}/verify",
  tags: ["Domains"],
  summary: "Verify DNS TXT ownership record",
  request: {
    params: DomainParams,
    body: { content: { "application/json": { schema: VerifyDomainBody } }, required: true },
  },
  responses: {
    200: {
      description: "Verified domain",
      content: { "application/json": { schema: DomainResponseSchema } },
    },
    ...errorResponses(400, 401, 404, 409, 503),
  },
});
