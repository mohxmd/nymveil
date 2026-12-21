import { describe, expect, test } from "bun:test";

import type {
  NotificationAttemptRecord,
  NotificationFailureCode,
  DestinationRecord,
} from "@nymveil/core";

import {
  createNotificationKey,
  createNotificationOrchestrator,
  type NotificationAttemptStore,
} from "./notifications";
import type { NotificationRequest } from "./types";

const now = new Date("2026-08-30T12:00:00.000Z");

const event: NotificationRequest = {
  eventId: "message-1@example.test",
  identityId: "identity-1",
  identityAddress: "github-k7x2@example.com",
  identityLabel: "GitHub",
  receivedAt: now,
  sender: "sender@example.test",
  subject: "Welcome",
};

function destination(
  id: string,
  provider: DestinationRecord["provider"] = "discord",
): DestinationRecord {
  return {
    id,
    userId: "user-1",
    provider,
    label: provider,
    targetRef: `${provider}-target-1`,
    enabled: true,
    createdAt: now,
    updatedAt: now,
  };
}

function createContext(
  send: (provider: string) => Promise<NotificationFailureCode | null> = async () => null,
  existing: NotificationAttemptRecord[] = [],
) {
  const attempts = new Map(existing.map((attempt) => [attempt.notificationKey, attempt]));
  const sentProviders: string[] = [];
  let id = 0;
  const attemptStore: NotificationAttemptStore = {
    findByNotificationKey: async (key) => attempts.get(key) ?? null,
    create: async (attempt) => {
      attempts.set(attempt.notificationKey, attempt);
      return attempt;
    },
    update: async (attempt) => {
      attempts.set(attempt.notificationKey, attempt);
      return attempt;
    },
  };
  const orchestrator = createNotificationOrchestrator({
    attemptStore,
    now: () => now,
    generateId: () => `attempt-${++id}`,
    notify: async (_event, dest) => {
      sentProviders.push(dest.provider);
      return send(dest.provider);
    },
  });

  return { attempts, orchestrator, sentProviders };
}

describe("notification orchestrator", () => {
  test("tracks independent provider results for each destination", async () => {
    const context = createContext(async (provider) =>
      provider === "discord" ? null : "provider_unavailable",
    );

    const result = await context.orchestrator.send(event, [
      destination("destination-1", "discord"),
      destination("destination-2", "telegram"),
    ]);

    expect(result.status).toBe("partially_failed");
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(["succeeded", "failed"]);
    expect(result.outcomes[1]?.attempt?.errorCode).toBe("provider_unavailable");
    expect(context.sentProviders.sort()).toEqual(["discord", "telegram"]);
  });

  test("does not send again when the stable notification key already exists", async () => {
    const existing: NotificationAttemptRecord = {
      id: "attempt-existing",
      notificationKey: await createNotificationKey(
        "message-1@example.test",
        "identity-1",
        "destination-1",
      ),
      userId: "user-1",
      identityId: "identity-1",
      destinationId: "destination-1",
      provider: "discord",
      status: "succeeded",
      attemptedAt: now,
      completedAt: now,
      errorCode: null,
      createdAt: now,
      updatedAt: now,
    };
    const context = createContext(async () => null, [existing]);

    const result = await context.orchestrator.send(event, [destination("destination-1")]);

    expect(result).toMatchObject({ status: "deduplicated" });
    expect(result.outcomes[0]).toMatchObject({ status: "duplicate", attempt: existing });
    expect(context.sentProviders).toEqual([]);
  });

  test("records dashboard destinations as successful metadata-only notifications", async () => {
    const context = createContext();

    const result = await context.orchestrator.send(event, [
      destination("destination-1", "dashboard"),
    ]);

    expect(result.status).toBe("succeeded");
    expect(result.outcomes[0]?.attempt?.errorCode).toBeNull();
    expect(context.sentProviders).toEqual([]);
  });

  test("does not resend a failed event automatically", async () => {
    const context = createContext(async () => "provider_rate_limited");

    const first = await context.orchestrator.send(event, [destination("destination-1")]);
    const second = await context.orchestrator.send(event, [destination("destination-1")]);

    expect(first.status).toBe("failed");
    expect(second.status).toBe("deduplicated");
    expect(context.sentProviders).toEqual(["discord"]);
  });

  test("records a transport error when the notifier throws", async () => {
    const context = createContext(async () => {
      throw new Error("credential store offline");
    });

    const result = await context.orchestrator.send(event, [destination("destination-1")]);

    expect(result.status).toBe("failed");
    expect(result.outcomes[0]?.attempt?.errorCode).toBe("transport_error");
  });

  test("returns an isolated failure when attempt persistence fails", async () => {
    const sentProviders: string[] = [];
    const attemptStore: NotificationAttemptStore = {
      findByNotificationKey: async () => null,
      create: async (attempt) => attempt,
      update: async (attempt) => {
        if (attempt.destinationId === "destination-1") {
          throw new Error("temporary database failure");
        }
        return attempt;
      },
    };
    const orchestrator = createNotificationOrchestrator({
      attemptStore,
      now: () => now,
      generateId: () => "attempt-1",
      notify: async (_event, dest) => {
        sentProviders.push(dest.provider);
        return null;
      },
    });

    const result = await orchestrator.send(event, [
      destination("destination-1", "discord"),
      destination("destination-2", "telegram"),
    ]);

    expect(result.status).toBe("partially_failed");
    expect(result.outcomes.map((outcome) => outcome.status)).toEqual(["failed", "succeeded"]);
    expect(sentProviders.sort()).toEqual(["discord", "telegram"]);
  });
});
