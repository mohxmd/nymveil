import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { submitCredentials } from "#lib/server/auth/credentials.ts";

import { registerSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({
  form: await superValidate(zod4(registerSchema)),
});

export const actions: Actions = {
  default: async (event) => {
    const form = await superValidate(event, zod4(registerSchema));
    const credentials = { ...form.data };
    form.data.password = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitCredentials(event, "sign-up", credentials);
    if (error) return message(form, error, { status: 400 });

    redirect(303, "/inbox");
  },
};
