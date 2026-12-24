import { error, fail } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import { expirySchema, lifetimeEnd, retentionSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const { identityId } = event.params;
  const { identities } = createApiClient(event);

  try {
    const [{ identity }, { destinations }] = await Promise.all([
      unwrap(identities[":id"].$get({ param: pathParams({ id: identityId }) })),
      unwrap(identities[":identityId"].destinations.$get({ param: pathParams({ identityId }) })),
    ]);
    const [expiryForm, retentionForm] = await Promise.all([
      superValidate(zod4(expirySchema)),
      superValidate({ hours: identity.messageRetentionHours }, zod4(retentionSchema)),
    ]);
    return { identity, destinations, expiryForm, retentionForm };
  } catch (cause) {
    if (!(cause instanceof ApiRequestError)) throw cause;
    error(cause.status, cause.message);
  }
};

export const actions: Actions = {
  expiry: async (event) => {
    const form = await superValidate(event, zod4(expirySchema));
    if (!form.valid) return fail(400, { form });

    try {
      await unwrap(
        createApiClient(event).identities[":id"].$patch({
          param: pathParams({ id: event.params.identityId }),
          json: { expiresAt: lifetimeEnd(form.data.lifetime) },
        }),
      );
      return { form };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return message(form, cause.message, { status: 400 });
    }
  },

  retention: async (event) => {
    const form = await superValidate(event, zod4(retentionSchema));
    if (!form.valid) return fail(400, { form });

    try {
      await unwrap(
        createApiClient(event).identities[":id"].$patch({
          param: pathParams({ id: event.params.identityId }),
          json: { messageRetentionHours: form.data.hours },
        }),
      );
      return { form };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return message(form, cause.message, { status: 400 });
    }
  },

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
