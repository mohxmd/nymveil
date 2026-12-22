import { z } from "@hono/zod-openapi";
import type { Context, ErrorHandler, NotFoundHandler } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";

import { NymveilError, type NymveilErrorCode } from "@nymveil/core";

export const apiErrorCodes = [
  "unauthenticated",
  "forbidden",
  "bad_request",
  "not_found",
  "conflict",
  "service_unavailable",
  "rate_limited",
  "quota_exceeded",
  "internal_error",
] as const;

export type ApiErrorCode = (typeof apiErrorCodes)[number];

export const ApiErrorSchema = z
  .object({
    error: z.object({
      code: z.enum(apiErrorCodes),
      message: z.string(),
    }),
  })
  .openapi("ApiError");

export type ApiErrorBody = z.infer<typeof ApiErrorSchema>;

/** HTTP-layer failure (auth, rate limiting) raised by middleware. */
export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: ContentfulStatusCode,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const domainErrorResponses: Record<
  NymveilErrorCode,
  { code: ApiErrorCode; status: ContentfulStatusCode }
> = {
  invalid_input: { code: "bad_request", status: 400 },
  not_found: { code: "not_found", status: 404 },
  conflict: { code: "conflict", status: 409 },
  invalid_state: { code: "conflict", status: 409 },
  unavailable: { code: "service_unavailable", status: 503 },
  // 403, not 429: waiting a minute will not help; torching or upgrading will.
  quota_exceeded: { code: "quota_exceeded", status: 403 },
};

const RETRY_AFTER_SECONDS = "60";

export function apiErrorResponse(
  c: Context,
  code: ApiErrorCode,
  status: ContentfulStatusCode,
  message: string,
) {
  if (status === 429 || status === 503) {
    c.header("Retry-After", RETRY_AFTER_SECONDS);
  }

  return c.json<ApiErrorBody>({ error: { code, message } }, status);
}

const errorDescriptions = {
  400: "Invalid request input",
  401: "Authentication required",
  403: "Not allowed: outside this API key's scope, or over a shared-domain quota",
  404: "Resource not found",
  409: "Conflict or invalid lifecycle state",
  429: "Rate limit exceeded",
  503: "Upstream service temporarily unavailable",
} as const;

type DocumentedErrorStatus = keyof typeof errorDescriptions;

/** Builds OpenAPI error response entries sharing the standard ApiError envelope. */
export function errorResponses<S extends readonly DocumentedErrorStatus[]>(...statuses: S) {
  return Object.fromEntries(
    statuses.map((status) => [
      status,
      {
        description: errorDescriptions[status],
        content: { "application/json": { schema: ApiErrorSchema } },
      },
    ]),
  ) as Record<
    S[number],
    {
      description: string;
      content: { "application/json": { schema: typeof ApiErrorSchema } };
    }
  >;
}

function errorCodeForStatus(status: number): ApiErrorCode {
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "internal_error";
  return "bad_request";
}

export const apiErrorHandler: ErrorHandler = (error, c) => {
  if (error instanceof ApiError) {
    return apiErrorResponse(c, error.code, error.status, error.message);
  }

  // Domain messages are authored for clients; anything else stays server-side.
  if (error instanceof NymveilError) {
    const { code, status } = domainErrorResponses[error.code];
    return apiErrorResponse(c, code, status, error.message);
  }

  if (error instanceof HTTPException) {
    return apiErrorResponse(
      c,
      errorCodeForStatus(error.status),
      error.status,
      error.message || "Request failed.",
    );
  }

  c.get("log")?.error(error);
  return apiErrorResponse(c, "internal_error", 500, "An internal server error occurred.");
};

export const apiNotFoundHandler: NotFoundHandler = (c) =>
  apiErrorResponse(c, "not_found", 404, "The requested resource was not found.");
