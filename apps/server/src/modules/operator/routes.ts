import { createRoute } from "@hono/zod-openapi";

import { errorResponses } from "#lib/errors";
import { jsonContent } from "#lib/openapi";

import { OperatorModel } from "./model";

export const listAccountsRoute = createRoute({
  method: "get",
  path: "/accounts",
  tags: ["Operator"],
  summary: "Find accounts, newest first",
  request: { query: OperatorModel.listQuery },
  responses: {
    200: jsonContent(OperatorModel.accountListResponse, "Up to 50 accounts"),
    ...errorResponses(400, 401, 403, 404),
  },
});

export const blockAccountRoute = createRoute({
  method: "post",
  path: "/accounts/{userId}/block",
  tags: ["Operator"],
  summary: "Block an account and sign it out everywhere",
  request: { params: OperatorModel.idParam },
  responses: {
    200: jsonContent(OperatorModel.okResponse, "Account blocked"),
    ...errorResponses(400, 401, 403, 404, 409),
  },
});

export const unblockAccountRoute = createRoute({
  method: "post",
  path: "/accounts/{userId}/unblock",
  tags: ["Operator"],
  summary: "Unblock an account",
  request: { params: OperatorModel.idParam },
  responses: {
    200: jsonContent(OperatorModel.okResponse, "Account unblocked"),
    ...errorResponses(400, 401, 403, 404),
  },
});

export const resumeSendingRoute = createRoute({
  method: "post",
  path: "/accounts/{userId}/resume-sending",
  tags: ["Operator"],
  summary: "Let an account send again after bounces or complaints paused it",
  request: { params: OperatorModel.idParam },
  responses: {
    200: jsonContent(OperatorModel.okResponse, "Sending resumed"),
    ...errorResponses(400, 401, 403, 404),
  },
});
