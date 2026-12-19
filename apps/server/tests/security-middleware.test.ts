import { describe, expect, test } from "bun:test";

import { createApp } from "#app";
import type { AuthInstance } from "#lib/router";
import type { RateLimiter } from "#middleware";

import { stubServices } from "./stub-services";

const session = {
  session: {
    id: "session-1",
    userId: "user-1",
    expiresAt: new Date("2026-09-01T12:00:00.000Z"),
  },
  user: {
    id: "user-1",
    name: "Test User",
    email: "test@example.com",
  },
};

function createAuthMock(sessionValue: typeof session | null): AuthInstance {
  return {
    api: {
      getSession: async () => sessionValue,
    },
    handler: async () => new Response(JSON.stringify({ status: "ok" })),
  } as unknown as AuthInstance;
}

function createLimiter(success: boolean) {
  const keys: string[] = [];
  const limiter: RateLimiter = {
    limit: async ({ key }) => {
      keys.push(key);
      return { success };
    },
  };

  return { keys, limiter };
}

describe("security middleware", () => {
  test("rejects over-limit API requests with retry metadata", async () => {
    const { keys, limiter } = createLimiter(false);
    const app = createApp({
      ...stubServices,
      auth: createAuthMock(session),
      corsOrigin: "http://localhost:5173",
      apiRateLimiter: limiter,
    });

    const response = await app.request("/api/me", {
      headers: { Cookie: "better-auth.session_token=test" },
    });

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("60");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("X-Frame-Options")).toBe("SAMEORIGIN");
    expect(keys).toEqual(["api:user:user-1"]);
    expect((await response.json()) as unknown).toEqual({
      error: {
        code: "rate_limited",
        message: "Too many requests. Please try again later.",
      },
    });
  });

  test("uses the client address for unauthenticated auth requests", async () => {
    const { keys, limiter } = createLimiter(true);
    const app = createApp({
      ...stubServices,
      auth: createAuthMock(null),
      corsOrigin: "http://localhost:5173",
      apiRateLimiter: limiter,
    });

    const response = await app.request("/api/auth/sign-in", {
      headers: { "CF-Connecting-IP": "203.0.113.10" },
    });

    expect(response.status).toBe(200);
    expect(keys).toEqual(["api:ip:203.0.113.10"]);
  });

  test("limits credential endpoints per client address", async () => {
    const { keys, limiter } = createLimiter(false);
    const app = createApp({
      ...stubServices,
      auth: createAuthMock(null),
      corsOrigin: "http://localhost:5173",
      authRateLimiter: limiter,
    });

    const response = await app.request("/api/auth/sign-in/email", {
      method: "POST",
      headers: { "CF-Connecting-IP": "203.0.113.10" },
    });

    expect(response.status).toBe(429);
    expect(keys).toEqual(["auth:ip:203.0.113.10"]);
  });

  test("leaves other auth requests to the general limit", async () => {
    const { keys, limiter } = createLimiter(false);
    const app = createApp({
      ...stubServices,
      auth: createAuthMock(null),
      corsOrigin: "http://localhost:5173",
      authRateLimiter: limiter,
    });

    const session = await app.request("/api/auth/get-session");
    const signOut = await app.request("/api/auth/sign-out", { method: "POST" });
    const signInGet = await app.request("/api/auth/sign-in/email");

    expect([session.status, signOut.status, signInGet.status]).toEqual([200, 200, 200]);
    expect(keys).toEqual([]);
  });

  test("resolves the session once per request across all middleware", async () => {
    let lookups = 0;
    const auth = {
      api: {
        getSession: async () => {
          lookups += 1;
          return session;
        },
      },
      handler: async () => new Response(null),
    } as unknown as AuthInstance;
    const app = createApp({
      ...stubServices,
      auth,
      corsOrigin: "http://localhost:5173",
      apiRateLimiter: createLimiter(true).limiter,
      deliveries: { listRecentAttempts: async () => [] },
    });

    const response = await app.request("/api/delivery-attempts");

    expect(response.status).toBe(200);
    expect(lookups).toBe(1);
  });

  test("fails closed when the rate limiter is unavailable", async () => {
    const limiter: RateLimiter = {
      limit: async () => {
        throw new Error("binding unavailable");
      },
    };
    const app = createApp({
      ...stubServices,
      auth: createAuthMock(null),
      corsOrigin: "http://localhost:5173",
      apiRateLimiter: limiter,
    });

    const response = await app.request("/api/me");

    expect(response.status).toBe(503);
    expect((await response.json()) as unknown).toEqual({
      error: {
        code: "service_unavailable",
        message: "Request protection is temporarily unavailable.",
      },
    });
  });
});
