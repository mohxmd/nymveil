import { error, fail, redirect } from "@sveltejs/kit";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  // Decrypted mail must not stay in the browser's cache.
  event.setHeaders({ "cache-control": "private, no-store" });

  try {
    const { message, content } = await unwrap(
      createApiClient(event).messages[":messageId"].$get({ param: pathParams(event.params) }),
    );
    if (message.direction !== "outbound") error(404, "Not found");
    return { message, text: content.text?.trim() ?? "" };
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    error(cause.status, cause.message);
  }
};

export const actions: Actions = {
  delete: async (event) => {
    try {
      await unwrap(
        createApiClient(event).messages[":messageId"].$delete({ param: pathParams(event.params) }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
    redirect(303, "/sent");
  },
};
