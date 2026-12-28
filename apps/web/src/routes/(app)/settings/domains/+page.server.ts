import { fail } from "@sveltejs/kit";
import { setError, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";
import { connectSchema, domainSchema } from "./schema";

async function readDomainParam(request: Request) {
  const domainId = (await request.formData()).get("domainId");
  return pathParams({ domainId: String(domainId) });
}

export const load: PageServerLoad = async (event) => {
  const { domains } = await unwrap(createApiClient(event).domains.$get());
  return { domains, origin: event.url.origin, form: await superValidate(zod4(domainSchema)) };
};

export const actions: Actions = {
  add: async (event) => {
    const form = await superValidate(event, zod4(domainSchema));
    if (!form.valid) return fail(400, { form });

    try {
      const { domain, verification } = await unwrap(
        createApiClient(event).domains.$post({ json: form.data }),
      );
      return { form, record: { domainId: domain.id, ...verification } };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return setError(form, "hostname", cause.message);
    }
  },

  newRecord: async (event) => {
    const param = await readDomainParam(event.request);

    try {
      const { domain, verification } = await unwrap(
        createApiClient(event).domains[":domainId"]["verification-token"].$post({ param }),
      );
      return { record: { domainId: domain.id, ...verification } };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  connect: async (event) => {
    const data = Object.fromEntries(await event.request.formData());
    const { domainId, ...json } = connectSchema.parse(data);

    try {
      return await unwrap(
        createApiClient(event).domains[":domainId"].cloudflare.$post({
          param: pathParams({ domainId }),
          json,
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  verify: async (event) => {
    const param = await readDomainParam(event.request);

    try {
      await unwrap(createApiClient(event).domains[":domainId"].verify.$post({ param }));
      return { verified: true };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  remove: async (event) => {
    const param = await readDomainParam(event.request);

    try {
      await unwrap(createApiClient(event).domains[":domainId"].$delete({ param }));
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  createKey: async (event) => {
    const param = await readDomainParam(event.request);

    try {
      const { forwardingKey } = await unwrap(
        createApiClient(event).domains[":domainId"]["forwarding-key"].$post({ param }),
      );
      return { forwardingKey };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
