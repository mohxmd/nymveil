/// <reference types="bun" />
import { expect, mock, test } from "bun:test";

let user: { id: string } | null = null;
mock.module("#lib/server/auth/session.ts", () => ({ getCurrentUser: async () => user }));

const { authenticationHandle, crossSiteHandle, handleFetch, securityHeadersHandle } =
  await import("../src/hooks.server");

async function visit(routeId: string, signedIn: boolean, query = ""): Promise<unknown> {
  user = signedIn ? { id: "user-1" } : null;
  const url = new URL(`https://web.test/${query}`);
  const input = {
    event: { route: { id: routeId }, locals: {}, url },
    resolve: async () => "page",
  };

  try {
    return await authenticationHandle(input as never);
  } catch (redirect) {
    return (redirect as { location: string }).location;
  }
}

test("app routes need a session", async () => {
  expect(await visit("/(app)/inbox", false)).toBe("/login");
  expect(await visit("/(app)/inbox", true)).toBe("page");
});

test("sign-in routes are for signed-out visitors", async () => {
  expect(await visit("/(auth)/login", true)).toBe("/inbox");
  expect(await visit("/(auth)/login", false)).toBe("page");
});

test("an app's request is kept when its user is already signed in", async () => {
  const request = "client_id=app&redirect_uri=http%3A%2F%2F127.0.0.1%2F&sig=abc%2B";
  expect(await visit("/(auth)/login", true, `?/password&${request}&error=x`)).toBe(
    "/connect?error",
  );
  expect(await visit("/(auth)/login", true, `?${request}`)).toBe(`/connect?${request}`);
  expect(await visit("/(auth)/login", true, "?client_id=app")).toBe("/inbox");
});

test("other sites can't send forms, but apps without a browser can", async () => {
  const form = "application/x-www-form-urlencoded";
  const send = async (headers: Record<string, string>, method = "POST") => {
    const request = new Request("https://web.test/api/auth/oauth2/token", { method, headers });
    const event = { request, url: new URL(request.url) };
    const resolve = async () => new Response("done");
    return (await crossSiteHandle({ event, resolve } as never)).status;
  };
  const cookie = "session=abc";
  const own = "https://web.test";

  expect(await send({ "content-type": form, origin: own, cookie })).toBe(200);
  expect(await send({ "content-type": form })).toBe(200);
  expect(await send({ "content-type": "application/json" })).toBe(200);

  for (const type of [form, "multipart/form-data; boundary=x", "text/plain", "TEXT/PLAIN"]) {
    expect(await send({ "content-type": type, origin: "https://evil.test" })).toBe(403);
    expect(await send({ "content-type": type, origin: "null", cookie })).toBe(403);
    expect(await send({ "content-type": type, cookie })).toBe(403);
  }
  expect(await send({ origin: "https://evil.test", cookie }, "DELETE")).toBe(403);
});

test("links from account emails open with or without a session", async () => {
  for (const route of ["/(auth)/reset-password", "/(auth)/email-verified"]) {
    expect(await visit(route, true)).toBe("page");
    expect(await visit(route, false)).toBe("page");
  }
});

test("api requests carry the visitor's ip and browser, other hosts don't get them", async () => {
  const visitor = { "cf-connecting-ip": "203.0.113.7", "user-agent": "Test Browser" };
  const event = {
    url: new URL("https://web.test/login"),
    request: new Request("https://web.test/login", { headers: visitor }),
  };
  const sentHeaders = async (url: string) => {
    const fetch = mock(async (request: Request) =>
      Response.json(Object.fromEntries(request.headers)),
    );
    const response = await handleFetch({ event, request: new Request(url), fetch } as never);
    return response.json();
  };

  expect(await sentHeaders("https://web.test/api/auth/sign-in/email")).toEqual(visitor);
  expect(await sentHeaders("https://other.test/")).toEqual({});
});

test("responses get security headers, but the API's own win", async () => {
  const api = new Response(null, { headers: { "referrer-policy": "no-referrer" } });
  const response = await securityHeadersHandle({ event: {}, resolve: () => api } as never);

  expect(response.headers.get("referrer-policy")).toBe("no-referrer");
  expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  expect(response.headers.get("strict-transport-security")).toBe("max-age=31536000");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
});
