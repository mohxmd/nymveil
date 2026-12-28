import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { submitToAuth } from "#lib/server/auth/account.ts";
import { afterSignIn, connectQuery } from "#lib/server/auth/connect-request.ts";

import { captchaField, registerSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent, url }) => {
  const query = connectQuery(url);
  const { signUp } = await parent();
  if (signUp === "closed") redirect(303, `/login${query && `?${query}`}`);
  return { connectQuery: query, form: await superValidate(zod4(registerSchema)) };
};

export const actions: Actions = {
  default: async (event) => {
    const data = await event.request.formData();
    const form = await superValidate(data, zod4(registerSchema));
    const { setupCode, ...credentials } = form.data;
    form.data.password = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "sign-up/email", credentials, {
      "x-captcha-response": String(data.get(captchaField) ?? ""),
      "x-setup-code": setupCode,
    });
    if (error) return message(form, error, { status: 400 });

    redirect(303, afterSignIn(event.url));
  },
};
