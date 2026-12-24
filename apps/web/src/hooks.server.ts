import { redirect } from "@sveltejs/kit";
import { sequence, type Handle, type HandleFetch } from "@sveltejs/kit/hooks";
import { createEvlogHooks } from "evlog/sveltekit";

import { afterSignIn } from "#lib/server/auth/connect-request.ts";
import { getCurrentUser } from "#lib/server/auth/session.ts";

const { handle: evlogHandle, handleError } = createEvlogHooks();

// The content security policy is in vite.config.ts, where SvelteKit adds nonces to it.
const securityHeaders = {
  "permissions-policy": "camera=(), geolocation=(), microphone=()",
  "referrer-policy": "same-origin",
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
  "x-robots-tag": "noindex",
};

export const securityHeadersHandle: Handle = async ({ event, resolve }) => {
  const response = await resolve(event);
  for (const [name, value] of Object.entries(securityHeaders)) {
    // Responses proxied from the API bring their own.
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  return response;
};

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
// What another site can send without the browser asking first. No type at all counts too.
const formTypes =
  /^(application\/x-www-form-urlencoded|multipart\/form-data|text\/(plain|ping))\b/i;

/**
 * Refuses forms sent by other sites. SvelteKit's own check also refuses every form without an
 * `Origin`, but that is how apps call the OAuth endpoints. Browsers always send one, and
 * without cookies there is no user to act for.
 */
export const crossSiteHandle: Handle = ({ event, resolve }) => {
  const { method, headers } = event.request;
  const type = headers.get("content-type");
  const origin = headers.get("origin");
  const foreign = origin ? origin !== event.url.origin : headers.has("cookie");

  if (!safeMethods.has(method) && (!type || formTypes.test(type)) && foreign) {
    return new Response("Cross-site form submissions are forbidden", { status: 403 });
  }
  return resolve(event);
};

// Pointless when signed in, unlike the links from account emails, which work either way.
const signedOutRoutes = new Set(["/(auth)/login", "/(auth)/register", "/(auth)/forgot-password"]);

// Access is checked here because form actions run before any layout load.
export const authenticationHandle: Handle = async ({ event, resolve }) => {
  const inApp = event.route.id?.startsWith("/(app)") ?? false;
  const inAuth = event.route.id?.startsWith("/(auth)") ?? false;

  event.locals.user = inApp || inAuth ? await getCurrentUser(event) : null;

  if (inApp && !event.locals.user) redirect(303, "/login");
  if (event.locals.user && signedOutRoutes.has(event.route.id ?? "")) {
    // An app's request that Better Auth turned down also ends up on the login page.
    const failed = event.url.searchParams.has("error");
    redirect(303, failed ? "/connect?error" : afterSignIn(event.url));
  }

  return resolve(event);
};

// Without the visitor's IP, all visitors share one rate limit. The user agent names their
// devices in Settings.
const forwardedHeaders = ["cf-connecting-ip", "user-agent"];

export const handleFetch: HandleFetch = ({ event, request, fetch }) => {
  if (new URL(request.url).origin === event.url.origin) {
    for (const name of forwardedHeaders) {
      const value = event.request.headers.get(name);
      if (value) request.headers.set(name, value);
    }
  }
  return fetch(request);
};

export const handle = sequence(
  securityHeadersHandle,
  evlogHandle,
  crossSiteHandle,
  authenticationHandle,
);

export { handleError };
