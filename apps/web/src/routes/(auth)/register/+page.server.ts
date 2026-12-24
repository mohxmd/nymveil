import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { submitToAuth } from "#lib/server/auth/account.ts";
import { afterSignIn, connectQuery } from "#lib/server/auth/connect-request.ts";

import { registerSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ url }) => ({
  connectQuery: connectQuery(url),
  form: await superValidate(zod4(registerSchema)),
});

export const actions: Actions = {
  default: async (event) => {
    const form = await superValidate(event, zod4(registerSchema));
    const credentials = { ...form.data };
    form.data.password = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "sign-up/email", credentials);
    if (error) return message(form, error, { status: 400 });

    redirect(303, afterSignIn(event.url));
  },
};
