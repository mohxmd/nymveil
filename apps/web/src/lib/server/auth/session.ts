import { error, type RequestEvent } from "@sveltejs/kit";

import type { AuthUser } from "$lib/api/types";
import { ApiRequestError, createApiClient, unwrap } from "$lib/server/api/client";

export type { AuthUser };

export async function getCurrentUser(
  event: Pick<RequestEvent, "fetch" | "request" | "url">,
): Promise<AuthUser | null> {
  const cookie = event.request.headers.get("cookie");

  if (!cookie) {
    return null;
  }

  try {
    const { user } = await unwrap(
      createApiClient(event).me.$get(undefined, { headers: { cookie } }),
    );
    return user;
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    if (cause.status === 401) return null;
    if (cause.code === "invalid_response") {
      throw error(502, "The authentication service returned an invalid response.");
    }
    throw error(503, "The authentication service is unavailable.");
  }
}
