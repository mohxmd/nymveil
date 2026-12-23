import { error, fail } from "@sveltejs/kit";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const { identityId } = event.params;
  const { identities } = createApiClient(event);

  try {
    const [{ identity }, { destinations }] = await Promise.all([
      unwrap(identities[":id"].$get({ param: pathParams({ id: identityId }) })),
      unwrap(identities[":identityId"].destinations.$get({ param: pathParams({ identityId }) })),
    ]);
    return { identity, destinations };
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    error(cause.status, cause.message);
  }
};

export const actions: Actions = {
  route: async (event) => {
    const fields = await event.request.formData();
    const param = pathParams({
      identityId: event.params.identityId,
      destinationId: String(fields.get("destinationId")),
    });
    const route = createApiClient(event).identities[":identityId"].destinations[":destinationId"];

    try {
      if (fields.get("selected") === "true") await unwrap(route.$put({ param }));
      else await unwrap(route.$delete({ param }));
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
