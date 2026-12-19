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
  createdAt: now,
  updatedAt: now,
};

function createMockDestinationService(
  overrides: Partial<DestinationService> = {},
): DestinationService {
  return {
    list: async () => [destinationRecord],
    create: async () => ({ ...destinationRecord, id: "destination-created" }),
    update: async () => ({ ...destinationRecord, enabled: false }),
    delete: async () => undefined,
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

  test("creates a dashboard destination without accepting provider secrets", async () => {
    let received: unknown;
    const app = createDestinationApp({
      create: async (_userId, input) => {
        received = input;
        return { ...destinationRecord, provider: "dashboard", targetRef: null };
      },
    });

    const response = await app.request("/api/destinations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ provider: "dashboard", label: "Dashboard", config: {} }),
    });

    expect(response.status).toBe(201);
    expect(received).toEqual({ provider: "dashboard", label: "Dashboard", config: {} });
    expect((await response.json()) as unknown).toMatchObject({
      destination: { provider: "dashboard", available: true },
    });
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
