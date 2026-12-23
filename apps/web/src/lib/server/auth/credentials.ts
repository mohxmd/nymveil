import type { RequestEvent } from "@sveltejs/kit";
import { z } from "zod";

// Better Auth and our own middleware (rate limits) shape their errors differently.
const errorSchema = z.union([
  z.object({ code: z.string() }),
  z.object({ error: z.object({ code: z.string() }) }).transform(({ error }) => error),
]);

const messages: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Wrong email or password.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists.",
  rate_limited: "Too many attempts. Wait a minute and try again.",
};

/** Signs in or up and sets the session cookie. Returns a message to show when it fails. */
export async function submitCredentials(
  event: Pick<RequestEvent, "fetch">,
  action: "sign-in" | "sign-up",
  credentials: { email: string; password: string; name?: string },
): Promise<string | null> {
  const response = await event.fetch(`/api/auth/${action}/email`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(credentials),
  });
  if (response.ok) return null;

  const error = errorSchema.safeParse(await response.json().catch(() => null));
  return messages[error.data?.code ?? ""] ?? "Something went wrong. Please try again.";
}
