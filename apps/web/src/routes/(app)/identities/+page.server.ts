import { fail } from "@sveltejs/kit";
import { message, setError, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";
import { identitySchema, lifetimeEnd } from "./schema";

export const load: PageServerLoad = async (event) => {
  const api = createApiClient(event);
  const [{ identities }, { domains }] = await Promise.all([
    unwrap(api.identities.$get()),
    unwrap(api.domains.$get()),
  ]);
  const usableDomains = domains.filter((domain) => domain.status === "verified");

  return {
    identities,
    domains: usableDomains,
    form: await superValidate({ domainId: usableDomains[0]?.id }, zod4(identitySchema), {
      errors: false,
    }),
  };
};

export const actions: Actions = {
  create: async (event) => {
    const form = await superValidate(event, zod4(identitySchema));
    if (!form.valid) return fail(400, { form });

    const { label, name, domainId } = form.data;
    const expiresAt = lifetimeEnd(form.data);

    try {
      await unwrap(
        createApiClient(event).identities.$post({
          json: { label, name: name || undefined, domainId, expiresAt },
        }),
      );
      return { form };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      if (cause.status === 409) return setError(form, "name", cause.message);
      return message(form, cause.message, { status: 400 });
    }
  },

  torch: async (event) => {
    const id = String((await event.request.formData()).get("id"));

    try {
      await unwrap(
        createApiClient(event).identities[":id"].torch.$post({ param: pathParams({ id }) }),
      );
      return { torched: true };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
