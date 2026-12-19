import { describe, expect, test } from "bun:test";

import { createTestApp } from "#tests/_helpers";

describe("authenticated API foundation", () => {
  test("rejects unauthenticated requests with a consistent error body", async () => {
    const app = createTestApp({
      session: null,
    });

    const response = await app.request("/api/me");

    expect(response.status).toBe(401);
    expect((await response.json()) as unknown).toEqual({
      error: {
        code: "unauthenticated",
        message: "Authentication is required.",
      },
    });
  });

  test("makes the authenticated user available to the handler", async () => {
    const app = createTestApp({});

    const response = await app.request("/api/me", {
      headers: { Cookie: "better-auth.session_token=test" },
    });

    expect(response.status).toBe(200);
    expect((await response.json()) as unknown).toMatchObject({
      user: { id: "user-1", email: "test@example.com" },
    });
  });

  test("returns a consistent not-found response", async () => {
    const app = createTestApp({
      session: null,
    });

    const response = await app.request("/missing");

    expect(response.status).toBe(404);
    expect((await response.json()) as unknown).toEqual({
      error: {
        code: "not_found",
        message: "The requested resource was not found.",
      },
    });
  });

  test("exposes OpenAPI 3.1 schema and Scalar docs", async () => {
    const app = createTestApp({
      session: null,
    });

    const specResponse = await app.request("/openapi.json");
    const docsResponse = await app.request("/docs");

    expect(specResponse.status).toBe(200);
    expect(docsResponse.status).toBe(200);
    const spec = (await specResponse.json()) as { openapi: string; info: { title: string } };
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.info.title).toBe("Nymveil API");
  });
});
