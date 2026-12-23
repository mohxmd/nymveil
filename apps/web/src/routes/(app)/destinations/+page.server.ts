import { fail } from "@sveltejs/kit";
import { message, superValidate, type Infer } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { failureMessages } from "#lib/notification-failures.ts";
import { ApiRequestError, createApiClient, pathParams, unwrap } from "#lib/server/api/client.ts";

import type { Actions, PageServerLoad } from "./$types";
import { createDestinationSchema, discordWebhookId, editDestinationSchema } from "./schema";

function toApiInput(data: Infer<typeof createDestinationSchema>) {
  const { provider, label, includeVerificationCode, url, botToken, chatId } = data;
  const shared = { label, includeVerificationCode };

  switch (provider) {
    case "telegram":
      return { ...shared, provider, targetRef: chatId, config: { botToken } };
    case "discord":
      return {
        ...shared,
        provider,
        targetRef: discordWebhookId(url) ?? "",
        config: { webhookUrl: url },
      };
    case "webhook":
      return { ...shared, provider, config: { url } };
  }
}

export const load: PageServerLoad = async (event) => {
  const { destinations } = await unwrap(createApiClient(event).destinations.$get());
  return { destinations, form: await superValidate(zod4(createDestinationSchema)) };
};

export const actions: Actions = {
  create: async (event) => {
    const form = await superValidate(event, zod4(createDestinationSchema));
    if (!form.valid) return fail(400, { form });

    try {
      const { signingSecret } = await unwrap(
        createApiClient(event).destinations.$post({ json: toApiInput(form.data) }),
      );
      return { form, signingSecret };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return message(form, cause.message, { status: 400 });
    }
  },

  edit: async (event) => {
    const form = await superValidate(event, zod4(editDestinationSchema));
    if (!form.valid) return fail(400, { form });

    const { id, ...changes } = form.data;
    try {
      await unwrap(
        createApiClient(event).destinations[":destinationId"].$patch({
          param: pathParams({ destinationId: id }),
          json: changes,
        }),
      );
      return { form };
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return message(form, cause.message, { status: 400 });
    }
  },

  toggle: async (event) => {
    const fields = await event.request.formData();

    try {
      await unwrap(
        createApiClient(event).destinations[":destinationId"].$patch({
          param: pathParams({ destinationId: String(fields.get("id")) }),
          json: { enabled: fields.get("enabled") === "true" },
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  test: async (event) => {
    const destinationId = String((await event.request.formData()).get("id"));

    try {
      const { errorCode } = await unwrap(
        createApiClient(event).destinations[":destinationId"].test.$post({
          param: pathParams({ destinationId }),
        }),
      );
      if (errorCode) return fail(400, { message: failureMessages[errorCode] });
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  newSecret: async (event) => {
    const destinationId = String((await event.request.formData()).get("id"));

    try {
      return await unwrap(
        createApiClient(event).destinations[":destinationId"]["signing-secret"].$post({
          param: pathParams({ destinationId }),
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },

  delete: async (event) => {
    const destinationId = String((await event.request.formData()).get("id"));

    try {
      await unwrap(
        createApiClient(event).destinations[":destinationId"].$delete({
          param: pathParams({ destinationId }),
        }),
      );
    } catch (cause) {
      if (!(cause instanceof ApiRequestError)) throw cause;
      return fail(cause.status, { message: cause.message });
    }
  },
};
