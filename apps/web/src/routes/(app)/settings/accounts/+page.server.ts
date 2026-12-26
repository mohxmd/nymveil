import { error, fail, type RequestEvent } from "@sveltejs/kit";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  if (!event.locals.user?.isOperator) error(404, "Not found");

  const search = event.url.searchParams.get("q")?.trim().slice(0, 320) ?? "";
  const { accounts } = await unwrap(
    createApiClient(event).operator.accounts.$get({ query: { q: search || undefined } }),
  );
  return { accounts, search, ownId: event.locals.user.id };
};

async function change(event: RequestEvent, action: "block" | "unblock" | "resume-sending") {
  const userId = String((await event.request.formData()).get("id"));

  try {
    await unwrap(
      createApiClient(event).operator.accounts[":userId"][action].$post({
        param: pathParams({ userId }),
      }),
    );
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    return fail(cause.status, { message: cause.message });
  }
}

export const actions: Actions = {
  block: (event) => change(event, "block"),
  unblock: (event) => change(event, "unblock"),
  resumeSending: (event) => change(event, "resume-sending"),
};
