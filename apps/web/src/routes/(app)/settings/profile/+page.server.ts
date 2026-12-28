import { fail } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { ApiRequestError, createApiClient, unwrap } from "#lib/server/api/client.ts";
import { submitToAuth } from "#lib/server/auth/account.ts";

import type { Actions, PageServerLoad } from "./$types";
import { operatorSchema, profileSchema } from "./schema";

export const load: PageServerLoad = async (event) => {
  const { user } = await event.parent();
  const api = createApiClient(event);
  const [options, { storageBytes }, { needsOperator }, profileForm, operatorForm] =
    await Promise.all([
      unwrap(api["sign-in-options"].$get()),
      unwrap(api.me.usage.$get()),
      unwrap(api.setup.$get()),
      superValidate({ name: user.name }, zod4(profileSchema), { errors: false }),
      superValidate(zod4(operatorSchema)),
    ]);
  const canVerifyEmail = options.emailEnabled && !event.locals.user?.emailVerified;
  return { canVerifyEmail, needsOperator, operatorForm, profileForm, storageBytes };
};

export const actions: Actions = {
  profile: async (event) => {
    const form = await superValidate(event, zod4(profileSchema));
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "update-user", form.data);
    return error ? message(form, error, { status: 400 }) : { form };
  },

  operator: async (event) => {
    const form = await superValidate(event, zod4(operatorSchema));
    const { setupCode } = form.data;
    form.data.setupCode = "";
    if (!form.valid) return fail(400, { form });

    try {
      await unwrap(createApiClient(event).setup.$post({ json: { setupCode } }));
    } catch (error) {
      if (!(error instanceof ApiRequestError)) throw error;
      return message(form, error.message, { status: 400 });
    }
    return { form };
  },

  verifyEmail: async (event) => {
    const error = await submitToAuth(event, "send-verification-email", {
      email: event.locals.user?.email,
    });
    if (error) return fail(400, { message: error });
  },
};
