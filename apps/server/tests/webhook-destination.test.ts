import { afterEach, describe, expect, test } from "bun:test";

import { createDestinationNotifier } from "#inbound/notifier";
import { createDestinationCredentialStore } from "#modules/destination/credentials";
import { serializeDestination } from "#modules/destination/model";
import { createDestinationService } from "#modules/destination/service";
import { user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";
import { verifyWebhook } from "@nymveil/notifications";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  const key = crypto.getRandomValues(new Uint8Array(32));
  const credentials = createDestinationCredentialStore(db, btoa(String.fromCharCode(...key)));
  return { credentials, destinations: createDestinationService(db, { credentials }) };
}

function captureRequests() {
  const requests: { headers: Headers; body: string }[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    requests.push({ headers: new Headers(init?.headers), body: String(init?.body) });
    return new Response(null, { status: 204 });
  }) as typeof fetch;
  return requests;
}

const event = {
  eventId: "event-1",
  identityId: "identity-1",
  identityAddress: "shop@example.com",
  identityLabel: "Shop",
  receivedAt: new Date(),
};

describe("webhook destinations", () => {
  test("deliveries verify with the secret from creation until it is rotated", async () => {
    const { credentials, destinations } = await createContext();
    const created = await destinations.create("user-1", {
      provider: "webhook",
      label: "Hooks",
      config: { url: "https://hooks.example.com/nymveil" },
    });
    const firstSecret = created.signingSecret;
    if (!firstSecret) throw new Error("no signing secret was returned");

    expect(created.destination.targetRef).toBe("hooks.example.com");
    // The secret is never part of the destination as served by the API.
    expect(JSON.stringify(serializeDestination(created.destination))).not.toContain("whsec_");

    const notify = createDestinationNotifier(credentials);
    const requests = captureRequests();

    await expect(notify(event, created.destination, { id: "attempt-1" })).resolves.toBeNull();
    const first = requests[0];
    if (!first) throw new Error("no request was sent");
    expect(await verifyWebhook(firstSecret, first.headers, first.body)).toBe(true);

    const rotated = await destinations.rotateSigningSecret("user-1", created.destination.id);
    expect(rotated).not.toBe(firstSecret);

    await notify(event, created.destination, { id: "attempt-2" });
    const second = requests[1];
    if (!second) throw new Error("no request was sent");
    expect(await verifyWebhook(rotated, second.headers, second.body)).toBe(true);
    expect(await verifyWebhook(firstSecret, second.headers, second.body)).toBe(false);
  });

  test("only webhooks have a secret to rotate, and only for their owner", async () => {
    const { destinations } = await createContext();
    const discord = await destinations.create("user-1", {
      provider: "discord",
      label: "Discord",
      targetRef: "channel",
      config: { webhookUrl: "https://discord.com/api/webhooks/1/token" },
    });
    expect(discord.signingSecret).toBeNull();

    await expect(
      destinations.rotateSigningSecret("user-1", discord.destination.id),
    ).rejects.toMatchObject({ code: "invalid_input" });

    const webhook = await destinations.create("user-1", {
      provider: "webhook",
      label: "Hooks",
      config: { url: "https://hooks.example.com/nymveil" },
    });
    await expect(
      destinations.rotateSigningSecret("user-2", webhook.destination.id),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
