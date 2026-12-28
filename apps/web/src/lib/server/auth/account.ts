import { error, type RequestEvent } from "@sveltejs/kit";
import { z } from "zod";

import type { SignInProvider } from "#lib/api/types.ts";

// Better Auth and the API's rate limiter shape their errors differently.
const errorSchema = z.union([
  z.object({ code: z.string() }),
  z.object({ error: z.object({ code: z.string() }) }).transform(({ error }) => error),
]);

export const accountBlocked =
  "This account is blocked. If you think that's a mistake, contact whoever runs this site.";

export const signUpClosed = "This Nymveil doesn't accept new accounts.";

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
  INVALID_TOKEN: "This link has expired or was already used.",
  INVALID_PASSWORD: "Wrong password.",
  ACCOUNT_BLOCKED: accountBlocked,
  PASSWORD_REQUIRED: "Enter your password.",
  RECENT_SIGN_IN_REQUIRED:
    "To confirm it's you, sign out, sign in again, and delete your account within 10 minutes.",
  SIGN_UP_CLOSED: signUpClosed,
  WRONG_SETUP_CODE: "Wrong setup code.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists.",
  DOMAIN_IN_USE: "Other people have addresses on a domain you own, so it can't be deleted yet.",
  EMAIL_LIMIT_REACHED: "That's enough emails for today. Try again tomorrow.",
  MISSING_RESPONSE: "Wait for the check that you're not a bot, then try again.",
  VERIFICATION_FAILED: "We couldn't confirm that you're not a bot. Please try again.",
  rate_limited: "Too many attempts. Wait a minute and try again.",
};

function postToAuth(
  event: Pick<RequestEvent, "fetch">,
  path: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  return event.fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function readFromAuth<T>(
  event: Pick<RequestEvent, "fetch">,
  path: string,
  schema: z.ZodType<T>,
): Promise<T> {
  const response = await event.fetch(`/api/auth/${path}`);
  if (!response.ok) error(503, "Your account couldn't be loaded.");
  return schema.parse(await response.json());
}

/**
 * Answers an app that asked to connect. Returns the address that takes the user back to it, or
 * null when the request has expired. `scope` lists what the app gets.
 */
export async function answerConnectRequest(
  event: Pick<RequestEvent, "fetch">,
  query: string,
  answer: { accept: true; scope: string } | { accept: false },
): Promise<string | null> {
  const response = await postToAuth(event, "oauth2/consent", { ...answer, oauth_query: query });
  if (!response.ok) return null;
  return z.object({ url: z.url() }).parse(await response.json()).url;
}

/** The provider's page to send the visitor to, or null when it can't be used. */
export async function startSocialSignIn(
  event: Pick<RequestEvent, "fetch">,
  provider: SignInProvider,
  paths: { done: string; failed: string },
): Promise<string | null> {
  const response = await postToAuth(event, "sign-in/social", {
    provider,
    callbackURL: paths.done,
    errorCallbackURL: paths.failed,
  });
  if (!response.ok) return null;
  return z.object({ url: z.url() }).parse(await response.json()).url;
}

/** How the user can sign in: "credential" is a password, the rest are providers. */
export async function listSignInMethods(event: Pick<RequestEvent, "fetch">): Promise<string[]> {
  const accounts = await readFromAuth(
    event,
    "list-accounts",
    z.array(z.object({ providerId: z.string() })),
  );
  return accounts.map(({ providerId }) => providerId);
}

/**
 * Calls a Better Auth endpoint that changes the account or session, and passes on any
 * cookie it sets. Returns a message to show when it fails.
 */
export async function submitToAuth(
  event: Pick<RequestEvent, "fetch">,
  path:
    | "sign-in/email"
    | "sign-up/email"
    | "update-user"
    | "change-password"
    | "revoke-session"
    | "delete-user"
    | "request-password-reset"
    | "reset-password"
    | "send-verification-email",
  body: Record<string, unknown>,
  headers?: Record<string, string>,
): Promise<string | null> {
  const response = await postToAuth(event, path, body, headers);
  if (response.ok) return null;

  const failure = errorSchema.safeParse(await response.json().catch(() => null));
  return messages[failure.data?.code ?? ""] ?? "Something went wrong. Please try again.";
}
