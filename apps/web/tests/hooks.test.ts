/// <reference types="bun" />
import { expect, mock, test } from "bun:test";

let user: { id: string } | null = null;
mock.module("#lib/server/auth/session.ts", () => ({ getCurrentUser: async () => user }));

const { authenticationHandle, handleFetch } = await import("../src/hooks.server");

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

test("auth routes are for signed-out visitors", async () => {
  expect(await visit("/(auth)/login", true)).toBe("/inbox");
  expect(await visit("/(auth)/login", false)).toBe("page");
});

test("api requests carry the visitor's ip, other hosts don't get it", async () => {
  const event = {
    url: new URL("https://web.test/login"),
    request: new Request("https://web.test/login", {
      headers: { "cf-connecting-ip": "203.0.113.7" },
    }),
  };
  const sentIp = async (url: string) => {
    const fetch = mock(
      async (request: Request) => new Response(request.headers.get("cf-connecting-ip")),
    );
    const response = await handleFetch({ event, request: new Request(url), fetch } as never);
    return response.text();
  };

  expect(await sentIp("https://web.test/api/auth/sign-in/email")).toBe("203.0.113.7");
  expect(await sentIp("https://other.test/")).toBe("");
});
