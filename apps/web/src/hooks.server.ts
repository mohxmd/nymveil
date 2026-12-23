import { redirect } from "@sveltejs/kit";
import { sequence, type Handle, type HandleFetch } from "@sveltejs/kit/hooks";
import { createEvlogHooks } from "evlog/sveltekit";

import { getCurrentUser } from "#lib/server/auth/session.ts";

const { handle: evlogHandle, handleError } = createEvlogHooks();

// Access is checked here because form actions run before any layout load.
export const authenticationHandle: Handle = async ({ event, resolve }) => {
  const inApp = event.route.id?.startsWith("/(app)") ?? false;
  const inAuth = event.route.id?.startsWith("/(auth)") ?? false;

  event.locals.user = inApp || inAuth ? await getCurrentUser(event) : null;

  if (inApp && !event.locals.user) redirect(303, "/login");
  if (inAuth && event.locals.user) redirect(303, "/inbox");

  return resolve(event);
};

// Forward the visitor's IP to the API. Without it, all visitors share one rate limit.
export const handleFetch: HandleFetch = ({ event, request, fetch }) => {
  const ip = event.request.headers.get("cf-connecting-ip");
  if (ip && new URL(request.url).origin === event.url.origin) {
    request.headers.set("cf-connecting-ip", ip);
  }
  return fetch(request);
};

export const handle = sequence(evlogHandle, authenticationHandle);

export { handleError };
