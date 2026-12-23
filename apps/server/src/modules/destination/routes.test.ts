import { describe, expect, test } from "bun:test";

import type { AuthSession } from "#lib/router";
import { createTestApp, testSession } from "#tests/_helpers";
import type { DestinationRecord } from "@nymveil/core";

import type { DestinationService, IdentityDestinationOption } from "./service";

const now = new Date("2026-08-30T12:00:00.000Z");

const destinationRecord: DestinationRecord = {
  id: "destination-1",
  userId: "user-1",
  provider: "discord",
  label: "Discord",
  targetRef: "provider-account-1",
  enabled: true,
  includeVerificationCode: false,
  createdAt: now,
  updatedAt: now,
};

function createMockDestinationService(
  overrides: Partial<DestinationService> = {},
): DestinationService {
  return {
    list: async () => [destinationRecord],
    create: async () => ({
      destination: { ...destinationRecord, id: "destination-created" },
      signingSecret: null,
    }),
    update: async () => ({ ...destinationRecord, enabled: false }),
    delete: async () => undefined,
    rotateSigningSecret: async () => "whsec_rotated",
    sendTest: async () => null,
    listForIdentity: async () =>
      [{ destination: destinationRecord, selected: true }] satisfies IdentityDestinationOption[],
    attachToIdentity: async () => ({
      identityId: "identity-1",
      destinationId: destinationRecord.id,
      createdAt: now,
    }),
    detachFromIdentity: async () => undefined,
    ...overrides,
  };
}

function createDestinationApp(
  overrides: Partial<DestinationService> = {},
  session: AuthSession | null = testSession,
) {
  return createTestApp({
    session,
    destinations: createMockDestinationService(overrides),
  });
}

describe("destination routes", () => {
  test("rejects unauthenticated requests", async () => {
    const response = await createDestinationApp({}, null).request("/api/destinations");

    expect(response.status).toBe(401);
  });

  test("returns safe destination metadata without target references", async () => {
    const app = createDestinationApp();
    const response = await app.request("/api/destinations");

    expect(response.status).toBe(200);
    expect((await response.json()) as unknown).toEqual({
      destinations: [
        {
          id: "destination-1",
          provider: "discord",
          label: "Discord",
          enabled: true,
          includeVerificationCode: false,
          available: true,
        },
      ],
    });
  });

  test("updates destination state through the authenticated boundary", async () => {
    let received: { userId: string; destinationId: string; enabled: boolean } | undefined;
    const app = createDestinationApp({
      update: async (userId, destinationId, input) => {
        const enabled = input.enabled ?? destinationRecord.enabled;
        received = { userId, destinationId, enabled };
        return { ...destinationRecord, enabled };
      },
    });

    const response = await app.request("/api/destinations/destination-1", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: false }),
    });

    expect(response.status).toBe(200);
    expect(received).toEqual({
      userId: "user-1",
      destinationId: "destination-1",
      enabled: false,
    });
    expect((await response.json()) as unknown).toMatchObject({
      destination: { enabled: false },
    });
  });

  test("refuses to create an inbox, which is system-managed", async () => {
    let called = false;
    const app = createDestinationApp({
      create: async () => {
        called = true;
        return { destination: destinationRecord, signingSecret: null };
      },
    });

    const response = await app.request("/api/destinations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "inbox", label: "Inbox", config: {} }),
    });

    expect(response.status).toBe(400);
    expect(called).toBe(false);
  });

  test("returns a webhook's signing secret once, uncached", async () => {
    const app = createDestinationApp({
      create: async () => ({
        destination: { ...destinationRecord, provider: "webhook" },
        signingSecret: "whsec_new",
      }),
    });

    const response = await app.request("/api/destinations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        provider: "webhook",
        label: "Hooks",
        config: { url: "https://hooks.example.com/nymveil" },
      }),
    });

    expect(response.status).toBe(201);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect((await response.json()) as unknown).toMatchObject({ signingSecret: "whsec_new" });
  });

  test.each(["http://hooks.example.com/x", "https://127.0.0.1/x", "https://localhost/x"])(
    "refuses webhook URL %s",
    async (url) => {
      const response = await createDestinationApp().request("/api/destinations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: "webhook", label: "Hooks", config: { url } }),
      });
      expect(response.status).toBe(400);
    },
  );

  test("reports the outcome of a test notification", async () => {
    const response = await createDestinationApp({
      sendTest: async (userId, destinationId) => {
        expect([userId, destinationId]).toEqual(["user-1", "destination-1"]);
        return "provider_rejected";
      },
    }).request("/api/destinations/destination-1/test", { method: "POST" });

    expect(response.status).toBe(200);
    expect(await response.json<unknown>()).toEqual({ errorCode: "provider_rejected" });
  });

  test("limits test notifications per user", async () => {
    const keys: string[] = [];
    let sent = false;
    const app = createTestApp({
      destinations: createMockDestinationService({
        sendTest: async () => {
          sent = true;
          return null;
        },
      }),
      destinationTestRateLimiter: {
        limit: async ({ key }) => {
          keys.push(key);
          return { success: false };
        },
      },
    });

    const response = await app.request("/api/destinations/destination-1/test", { method: "POST" });
    expect(response.status).toBe(429);
    expect(keys).toEqual(["destination:test:user:user-1"]);
    expect(sent).toBe(false);
  });

  test("deletes an owned destination through the authenticated boundary", async () => {
    let received: { userId: string; destinationId: string } | undefined;
    const app = createDestinationApp({
      delete: async (userId, destinationId) => {
        received = { userId, destinationId };
      },
    });

    const response = await app.request("/api/destinations/destination-1", {
      method: "DELETE",
    });

    expect(response.status).toBe(200);
    expect(received).toEqual({ userId: "user-1", destinationId: "destination-1" });
    expect((await response.json()) as unknown).toEqual({ ok: true });
  });

  test("supports identity route selection changes", async () => {
    let added = false;
    let removed = false;
    const app = createDestinationApp({
      attachToIdentity: async () => {
        added = true;
        return { identityId: "identity-1", destinationId: destinationRecord.id, createdAt: now };
      },
      detachFromIdentity: async () => {
        removed = true;
      },
    });

    const addResponse = await app.request("/api/identities/identity-1/destinations/destination-1", {
      method: "PUT",
    });
    const removeResponse = await app.request(
      "/api/identities/identity-1/destinations/destination-1",
      { method: "DELETE" },
    );

    expect(addResponse.status).toBe(200);
    expect(removeResponse.status).toBe(200);
    expect(added).toBe(true);
    expect(removed).toBe(true);
  });
});
