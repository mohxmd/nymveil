import { error, fail, redirect, type RequestEvent } from "@sveltejs/kit";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import { inboxHref } from "../inbox-href";
import type { Actions, PageServerLoad, RouteParams } from "./$types";

export const load: PageServerLoad = async (event) => {
  // Decrypted mail must not stay in the browser's cache.
  event.setHeaders({ "cache-control": "private, no-store" });

  try {
    return await unwrap(
      createApiClient(event).messages[":messageId"].$get({ param: pathParams(event.params) }),
    );
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    error(cause.status, cause.message);
  }
};

async function setRead(event: RequestEvent<RouteParams>, read: boolean) {
  try {
    await unwrap(
      createApiClient(event).messages[":messageId"].$patch({
        param: pathParams(event.params),
        json: { read },
      }),
    );
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    return fail(cause.status, { message: cause.message });
  }
}

export const actions: Actions = {
  loadImages: async (event) => {
    event.setHeaders({ "cache-control": "private, no-store" });
    try {
      const images = await unwrap(
        createApiClient(event).messages[":messageId"]["remote-images"].$post({
          param: pathParams(event.params),
        }),
      );
      return { images };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  read: (event) => setRead(event, true),

  unread: async (event) => {
    const failure = await setRead(event, false);
    if (failure) return failure;
    // Staying on the message would mark it read again.
    redirect(303, inboxHref(event.url));
  },

  delete: async (event) => {
    try {
      await unwrap(
        createApiClient(event).messages[":messageId"].$delete({ param: pathParams(event.params) }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
    redirect(303, inboxHref(event.url));
  },
};
