import { fail } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";
import { apiKeySchema } from "./schema";

export const load: PageServerLoad = async (event) => {
  const api = createApiClient(event);
  const [{ apiKeys }, { connectedApps }] = await Promise.all([
    unwrap(api["api-keys"].$get()),
    unwrap(api["connected-apps"].$get()),
  ]);
  return {
    apiKeys,
    connectedApps,
    mcpUrl: new URL("/mcp", event.url).href,
    form: await superValidate(zod4(apiKeySchema)),
  };
};

export const actions: Actions = {
  create: async (event) => {
    const form = await superValidate(event, zod4(apiKeySchema));
    if (!form.valid) return fail(400, { form });

    const { name, scope, lifetime } = form.data;
    const expiresInDays = lifetime === "never" ? null : Number(lifetime);

    try {
      const { key } = await unwrap(
        createApiClient(event)["api-keys"].$post({ json: { name, scope, expiresInDays } }),
      );
      return { form, key };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return message(form, cause.message, { status: 400 });
    }
  },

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

  revoke: async (event) => {
    const apiKeyId = String((await event.request.formData()).get("id"));

    try {
      await unwrap(
        createApiClient(event)["api-keys"][":apiKeyId"].$delete({
          param: pathParams({ apiKeyId }),
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
