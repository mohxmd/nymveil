import type { RequestEvent, RequestHandler } from "@sveltejs/kit";
import { env } from "cloudflare:workers";

import { PUBLIC_SERVER_URL } from "$app/env/public";

function createApiUrl(event: RequestEvent): URL {
  const path = event.params.path;

  if (!path) {
    throw new Error("An API path is required.");
  }

  const target = new URL(`/api/${path}`, PUBLIC_SERVER_URL);
  target.search = event.url.search;
  return target;
}

const proxy: RequestHandler = async (event) => {
  const headers = new Headers(event.request.headers);
  headers.delete("host");

  const url = createApiUrl(event);
  const init = {
    method: event.request.method,
    headers,
    body: ["GET", "HEAD"].includes(event.request.method) ? undefined : event.request.body,
    redirect: "manual",
    // Node (`vite dev`) refuses to send a streamed body without this.
    duplex: "half",
  } as RequestInit;

  // Deployed: the service binding keeps the request inside Cloudflare, so the API
  // sees the caller's cf-connecting-ip instead of this Worker's. `vite dev` has no
  // bindings and goes over the network.
  const response = env.SERVER ? await env.SERVER.fetch(url, init) : await event.fetch(url, init);

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
};

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const OPTIONS = proxy;
