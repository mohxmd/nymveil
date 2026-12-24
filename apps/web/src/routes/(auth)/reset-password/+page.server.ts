import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { submitToAuth } from "#lib/server/auth/account.ts";

import { resetPasswordSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({
  form: await superValidate(zod4(resetPasswordSchema)),
});

export const actions: Actions = {
  default: async (event) => {
    const form = await superValidate(event, zod4(resetPasswordSchema));
    const reset = { ...form.data };
    form.data.newPassword = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "reset-password", reset);
    if (error) return message(form, error, { status: 400 });

    redirect(303, "/login?password-changed");
  },
};
