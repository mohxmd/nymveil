import { fail, redirect } from "@sveltejs/kit";
import { z } from "zod";

import { answerConnectRequest, readFromAuth } from "#lib/server/auth/account.ts";
import { connectQuery } from "#lib/server/auth/connect-request.ts";

import type { Actions, PageServerLoad, RequestEvent } from "./$types";

const FULL_ACCESS = "mail:all";

const appSchema = z.object({ client_id: z.string(), client_name: z.string().optional() });

const EXPIRED = "This request has expired. Go back to the app and connect again.";

const requestedScopes = (url: URL) => url.searchParams.get("scope")?.split(" ") ?? [];

/** Where the app takes over, or null when it runs on the user's own device. */
function returnHost(redirectUri: string | null): string | null {
  if (!redirectUri || !URL.canParse(redirectUri)) return null;
  const { protocol, hostname, host } = new URL(redirectUri);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  return protocol === "https:" && !local ? host : null;
}

export const load: PageServerLoad = async (event) => {
  const { url, locals } = event;
  const query = connectQuery(url);
  if (!query) return { app: null };
  if (!locals.user) redirect(303, `/login?${query}`);

  const clientId = url.searchParams.get("client_id") ?? "";
  const app = await readFromAuth(
    event,
    `oauth2/public-client?${new URLSearchParams({ client_id: clientId })}`,
    appSchema,
  );
  return {
    query,
    email: locals.user.email,
    app: {
      name: app.client_name ?? "An app",
      // An app identified by an address is described by a file there, so that site vouches for it.
      verifiedHost: app.client_id.startsWith("https://") ? new URL(app.client_id).host : null,
      returnHost: returnHost(url.searchParams.get("redirect_uri")),
      wantsFullAccess: requestedScopes(url).includes(FULL_ACCESS),
    },
  };
};

async function answer(event: RequestEvent, accept: boolean) {
  const query = connectQuery(event.url);
  if (!event.locals.user) redirect(303, `/login?${query}`);

  const access = accept && (await event.request.formData()).get("access");
  const scope = requestedScopes(event.url)
    .filter((name) => name !== FULL_ACCESS || access === "all")
    .join(" ");
  const returnTo = await answerConnectRequest(
    event,
    query,
    accept ? { accept, scope } : { accept },
  );
  return returnTo ? { returnTo, connected: accept } : fail(400, { message: EXPIRED });
}

export const actions: Actions = {
  allow: (event) => answer(event, true),
  cancel: (event) => answer(event, false),
};
