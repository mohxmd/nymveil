import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { submitToAuth } from "#lib/server/auth/account.ts";

import { forgotPasswordSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ parent }) => {
  const { emailEnabled } = await parent();
  if (!emailEnabled) redirect(303, "/login");
  return { form: await superValidate(zod4(forgotPasswordSchema)) };
};

export const actions: Actions = {
  default: async (event) => {
    const form = await superValidate(event, zod4(forgotPasswordSchema));
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "request-password-reset", form.data);
    if (error) return message(form, error, { status: 400 });

    return { form, sentTo: form.data.email };
  },
};
