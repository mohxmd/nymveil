import { fail } from "@sveltejs/kit";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const { connectedApps } = await unwrap(createApiClient(event)["connected-apps"].$get());
  return { connectedApps, mcpUrl: new URL("/mcp", event.url).href };
};

export const actions: Actions = {
  disconnect: async (event) => {
    const appId = String((await event.request.formData()).get("id"));

    try {
      await unwrap(
        createApiClient(event)["connected-apps"][":appId"].$delete({
          param: pathParams({ appId }),
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
