import { fail } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";
import { PUBLIC_SERVER_URL } from "$app/env/public";

import type { Actions, PageServerLoad } from "./$types";
import { apiKeySchema } from "./schema";

export const load: PageServerLoad = async (event) => {
  const { apiKeys } = await unwrap(createApiClient(event)["api-keys"].$get());
  return {
    apiKeys,
    mcpUrl: new URL("/mcp", PUBLIC_SERVER_URL).href,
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
