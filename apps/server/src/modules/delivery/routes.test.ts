import { describe, expect, test } from "bun:test";

import type { AuthSession } from "#lib/router";
import { createTestApp, testSession } from "#tests/_helpers";
import type { DeliveryAttemptRecord } from "@nymveil/core";

import type { DeliveryService } from "./service";

const now = new Date("2026-08-30T12:00:00.000Z");

const attempt: DeliveryAttemptRecord = {
  id: "attempt-1",
  deliveryKey: "message-1:destination-1",
  userId: "user-1",
  identityId: "identity-1",
  destinationId: "destination-1",
  provider: "discord",
  status: "failed",
  attemptedAt: now,
  completedAt: now,
  errorCode: "provider_rejected",
  createdAt: now,
  updatedAt: now,
};

function createDeliveryApp(
  listRecentAttempts: DeliveryService["listRecentAttempts"] = async () => [attempt],
  session: AuthSession | null = testSession,
) {
  return createTestApp({
    session,
    deliveries: { listRecentAttempts },
  });
}

describe("delivery metadata routes", () => {
  test("rejects unauthenticated requests", async () => {
    const response = await createDeliveryApp(undefined, null).request("/api/delivery-attempts");

    expect(response.status).toBe(401);
  });

  test("returns safe delivery metadata for the authenticated user", async () => {
    let received: { userId: string; limit: number } | undefined;
    const response = await createDeliveryApp(async (userId, limit) => {
      received = { userId, limit: limit ?? 50 };
      return [attempt];
    }).request("/api/delivery-attempts?limit=2");

    expect(response.status).toBe(200);
    expect(received).toEqual({ userId: "user-1", limit: 2 });
    expect((await response.json()) as unknown).toEqual({
      attempts: [
        {
          id: "attempt-1",
          identityId: "identity-1",
          destinationId: "destination-1",
          provider: "discord",
          status: "failed",
          attemptedAt: now.toISOString(),
          completedAt: now.toISOString(),
          errorCode: "provider_rejected",
        },
      ],
    });
  });

  test("rejects invalid query parameters with a safe error", async () => {
    const response = await createDeliveryApp().request("/api/delivery-attempts?limit=101");

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("bad_request");
  });
});
