/// <reference types="bun" />
import { expect, mock, test } from "bun:test";

let user: { id: string } | null = null;
mock.module("#lib/server/auth/session.ts", () => ({ getCurrentUser: async () => user }));

const { authenticationHandle, handleFetch, securityHeadersHandle } =
  await import("../src/hooks.server");

async function visit(routeId: string, signedIn: boolean): Promise<unknown> {
  user = signedIn ? { id: "user-1" } : null;
  const input = { event: { route: { id: routeId }, locals: {} }, resolve: async () => "page" };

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
});
