import type { RequestEvent } from "@sveltejs/kit";
import { hc, type ClientResponse } from "hono/client";
import type { AppType } from "server/app";
import { z } from "zod";

import type { ApiClient } from "#lib/api/types.ts";

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
});

type SuccessStatus = 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226;

type SuccessBody<R> =
  R extends ClientResponse<infer T, infer Status, "json">
    ? Status extends SuccessStatus
      ? T
      : never
    : never;

/** Typed client for the API, sent through SvelteKit's `/api` proxy with the caller's cookies. */
export function createApiClient(event: Pick<RequestEvent, "fetch" | "url">): ApiClient {
  return hc<AppType>(event.url.origin, { fetch: event.fetch }).api;
}

/** Hono's client inserts path params verbatim, so encode them to keep ids from changing the path. */
export function pathParams<T extends Record<string, string>>(params: T): T {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [key, encodeURIComponent(value)]),
  ) as T;
}

/** Resolves to the success body, or throws `ApiRequestError` with the API's error code and message. */
export async function unwrap<R extends ClientResponse<unknown>>(
  request: Promise<R>,
): Promise<SuccessBody<R>> {
  const response = await request;
  let payload: unknown = null;

  try {
    payload = await response.json();
  } catch {
    // Handled below as an invalid response.
  }

  if (!response.ok) {
    const parsedError = apiErrorSchema.safeParse(payload);

    throw new ApiRequestError(
      response.status,
      parsedError.success ? parsedError.data.error.code : "request_failed",
      parsedError.success ? parsedError.data.error.message : "The request could not be completed.",
    );
  }

  if (payload === null) {
    throw new ApiRequestError(502, "invalid_response", "The server returned an invalid response.");
  }

  return payload as SuccessBody<R>;
}
