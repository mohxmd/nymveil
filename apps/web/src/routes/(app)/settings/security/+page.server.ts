import { fail, redirect } from "@sveltejs/kit";
import { message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import { listSignInMethods, submitToAuth } from "#lib/server/auth/account.ts";
import { listDevices, signOutDevice } from "#lib/server/auth/devices.ts";

import type { Actions, PageServerLoad } from "./$types";
import { deleteAccountSchema, passwordSchema } from "./schema";

export const load: PageServerLoad = async (event) => {
  const [devices, signInMethods, passwordForm, deleteForm] = await Promise.all([
    listDevices(event),
    listSignInMethods(event),
    superValidate(zod4(passwordSchema)),
    superValidate(zod4(deleteAccountSchema)),
  ]);
  return { devices, signInMethods, passwordForm, deleteForm };
};

export const actions: Actions = {
  password: async (event) => {
    const form = await superValidate(event, zod4(passwordSchema));
    const passwords = { ...form.data };
    form.data = { currentPassword: "", newPassword: "" };
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "change-password", {
      ...passwords,
      revokeOtherSessions: true,
    });
    return error ? message(form, error, { status: 400 }) : { form };
  },

  signOutDevice: async (event) => {
    const id = String((await event.request.formData()).get("id"));

    const error = await signOutDevice(event, id);
    if (error) return fail(400, { message: error });
  },

  deleteAccount: async (event) => {
    const form = await superValidate(event, zod4(deleteAccountSchema));
    const { password } = form.data;
    form.data.password = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "delete-user", { password: password || undefined });
    if (error) return message(form, error, { status: 400 });

    redirect(303, "/register");
  },
};
