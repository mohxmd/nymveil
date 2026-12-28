import { redirect } from "@sveltejs/kit";
import { fail, message, superValidate } from "sveltekit-superforms";
import { zod4 } from "sveltekit-superforms/adapters";

import {
  accountBlocked,
  signUpClosed,
  startSocialSignIn,
  submitToAuth,
} from "#lib/server/auth/account.ts";
import { afterSignIn, connectQuery } from "#lib/server/auth/connect-request.ts";

import { loginSchema, socialSchema } from "../schema";
import type { Actions, PageServerLoad } from "./$types";

// Better Auth sends people here with `?error=` when signing in with a provider fails.
const socialErrors: Record<string, string> = {
  ACCOUNT_BLOCKED: accountBlocked,
  SIGN_UP_CLOSED: signUpClosed,
  access_denied: "Sign-in was cancelled.",
  account_not_linked: "An account with this email already exists. Sign in the way you did before.",
  email_not_found: "That account has no email address, so it can't be used here.",
};

export const load: PageServerLoad = async ({ parent, url }) => {
  const query = connectQuery(url);
  const { signUp } = await parent();
  if (signUp === "setup") redirect(303, `/register${query && `?${query}`}`);

  const error = url.searchParams.get("error");
  return {
    form: await superValidate(zod4(loginSchema)),
    connectQuery: query,
    passwordChanged: url.searchParams.has("password-changed"),
    socialError: error && (socialErrors[error] ?? "That didn't work. Please try again."),
  };
};

export const actions: Actions = {
  social: async (event) => {
    const query = connectQuery(event.url);
    const { data } = socialSchema.safeParse(Object.fromEntries(await event.request.formData()));
    const url =
      data &&
      (await startSocialSignIn(event, data.provider, {
        done: afterSignIn(event.url),
        failed: query ? `/login?${query}` : "/login",
      }));
    if (!url) redirect(303, "/login?error=unavailable");
    // The address comes from the API, never from the visitor.
    redirect(303, url, { external: true });
  },

  password: async (event) => {
    const form = await superValidate(event, zod4(loginSchema));
    const credentials = { ...form.data };
    form.data.password = "";
    if (!form.valid) return fail(400, { form });

    const error = await submitToAuth(event, "sign-in/email", credentials);
    if (error) return message(form, error, { status: 400 });

    redirect(303, afterSignIn(event.url));
  },
};
