import type { RequestEvent } from "@sveltejs/kit";
import { z } from "zod";

// Better Auth and our own middleware (rate limits) shape their errors differently.
const errorSchema = z.union([
  z.object({ code: z.string() }),
  z.object({ error: z.object({ code: z.string() }) }).transform(({ error }) => error),
]);

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
  INVALID_PASSWORD: "Wrong password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists.",
  DOMAIN_IN_USE: "Other people have addresses on a domain you own, so it can't be deleted yet.",
  rate_limited: "Too many attempts. Wait a minute and try again.",
};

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
    | "delete-user",
  body: Record<string, unknown>,
): Promise<string | null> {
  const response = await event.fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return null;

  const error = errorSchema.safeParse(await response.json().catch(() => null));
  return messages[error.data?.code ?? ""] ?? "Something went wrong. Please try again.";
}
