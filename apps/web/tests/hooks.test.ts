/// <reference types="bun" />
import { expect, mock, test } from "bun:test";

let user: { id: string } | null = null;
mock.module("#lib/server/auth/session.ts", () => ({ getCurrentUser: async () => user }));

const { authenticationHandle } = await import("../src/hooks.server");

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
  expect(await visit("/(auth)/login", true)).toBe("/");
  expect(await visit("/(auth)/login", false)).toBe("page");
});
