import { describe, expect, test } from "bun:test";

import { eq } from "drizzle-orm";

import { runExpirationCleanup } from "#jobs/cleanup";
import { createOperatorService } from "#modules/operator/service";
import { incrementUsage, OUTBOUND_METRIC } from "#modules/usage/counter";
import { usageDay } from "@nymveil/core";
import { deliveryEvent, domain, identity, message, user } from "@nymveil/db";
import { createTestDb } from "@nymveil/db/testing";

import { createDeliveryReports } from "./delivery-reports";
import { createDeliveryQueueHandler, parseDeliveryEvent } from "./queue-handler";

const now = new Date("2026-12-26T12:00:00.000Z");

function event(kind: string, id: string, payload: Record<string, unknown> = {}) {
  return {
    type: `cf.email.sending.message.${kind}`,
    source: { type: "email.sending", zoneId: "zone", domain: "ali.com" },
    payload: {
      eventId: id,
      messageId: `provider-${id}`,
      sender: "hello@ali.com",
      recipient: "sara@shop.test",
      terminal: true,
      delivery: { status: kind },
      ...(kind === "bounced" && { bounce: { type: "hard", reason: "550 unknown user" } }),
      ...payload,
    },
    metadata: { eventTimestamp: now.toISOString() },
  };
}

async function createContext() {
  const db = await createTestDb();
  await db.insert(user).values({ id: "ali", name: "Ali", email: "ali@example.com" });
  await db
    .insert(domain)
    .values({ id: "d1", userId: "ali", hostname: "ali.com", status: "verified" });
  await db.insert(identity).values({
    id: "i1",
    userId: "ali",
    domainId: "d1",
    localPart: "hello",
    address: "hello@ali.com",
    label: "Shop",
  });

  async function addSent(id: string, minute: number, providerMessageId: string | null = null) {
    await db.insert(message).values({
      id,
      userId: "ali",
      identityId: "i1",
      direction: "outbound",
      dedupeKey: id,
      fromAddress: "hello@ali.com",
      toAddresses: ["Sara@shop.test"],
      sizeBytes: 1,
      storageKey: id,
      providerMessageId,
      expiresAt: new Date(now.getTime() + 1000),
      createdAt: new Date(now.getTime() - 3_600_000 + minute * 60_000),
    });
  }

  const results: string[] = [];
  const handle = createDeliveryQueueHandler(createDeliveryReports(db, { now: () => now }));
  const deliver = (...bodies: unknown[]) =>
    handle({
      messages: bodies.map((body) => ({
        body,
        ack: () => results.push("ack"),
        retry: () => results.push("retry"),
      })),
    } as never);

  const problems = async () =>
    Object.fromEntries(
      (await db.select().from(message)).map(({ id, deliveryProblem }) => [id, deliveryProblem]),
    );
  const pausedReason = async () => (await db.select().from(user))[0]?.sendingPausedReason;

  return { db, addSent, deliver, results, problems, pausedReason };
}

describe("delivery reports", () => {
  test("mark the email they are about, by its id", async () => {
    const { addSent, deliver, problems } = await createContext();
    await addSent("first", 1, "provider-e1");
    await addSent("second", 2);

    await deliver(event("bounced", "e1"));
    expect(await problems()).toEqual({ first: "bounced", second: null });
  });

  test("without a known id, mark the latest email to that person, once", async () => {
    const { addSent, deliver, problems } = await createContext();
    await addSent("first", 1);
    await addSent("second", 2);

    await deliver(event("bounced", "e1"), event("bounced", "e1"));
    expect(await problems()).toEqual({ first: null, second: "bounced" });
  });

  test("a complaint replaces a bounce, but not the other way around", async () => {
    const { addSent, deliver, problems } = await createContext();
    await addSent("m", 1, "same");
    await deliver(
      event("bounced", "e1", { messageId: "same" }),
      event("complained", "e2", { messageId: "same" }),
      event("bounced", "e3", { messageId: "same" }),
    );
    expect(await problems()).toEqual({ m: "complained" });
  });

  test("two complaints pause sending, even when the emails were deleted", async () => {
    const { db, deliver, pausedReason } = await createContext();
    await deliver(event("complained", "e1"), event("complained", "e1"));
    expect(await pausedReason()).toBeNull();
    await deliver(event("complained", "e2"));
    expect(await pausedReason()).toBe("complaints");

    // Resuming starts over, so the next single complaint doesn't pause it again.
    await createOperatorService(db).resumeSending("ali");
    await deliver(event("complained", "e3"));
    expect(await pausedReason()).toBeNull();
  });

  test("bounces pause sending once there are enough emails to judge", async () => {
    const { db, deliver, pausedReason } = await createContext();
    const count = { userId: "ali", metric: OUTBOUND_METRIC, period: usageDay(now), now };
    for (let sent = 0; sent < 50; sent += 1) await incrementUsage(db, count);

    await deliver(event("failed", "f1"), event("bounced", "s1", { bounce: { type: "soft" } }));
    await deliver(event("bounced", "e1"));
    expect(await pausedReason()).toBeNull();
    await deliver(event("bounced", "e2"));
    expect(await pausedReason()).toBe("bounces");
  });

  test("ignore other events and mail that no address sent", async () => {
    const { db, deliver, results } = await createContext();
    expect(parseDeliveryEvent(event("delivered", "e1"))).toBeNull();
    await deliver(event("delivered", "e1"), event("bounced", "e2", { sender: "noreply@ali.com" }), {
      type: "something else",
    });
    expect(results).toEqual(["ack", "ack", "ack"]);
    expect(await db.select().from(deliveryEvent)).toEqual([]);
  });

  test("are tried again when the database fails", async () => {
    const results: string[] = [];
    const handle = createDeliveryQueueHandler({ record: () => Promise.reject(new Error("down")) });
    await handle({
      messages: [
        {
          body: event("bounced", "e1"),
          ack: () => results.push("ack"),
          retry: () => results.push("retry"),
        },
      ],
    } as never);
    expect(results).toEqual(["retry"]);
  });

  test("are deleted by the cleanup after they stop counting", async () => {
    const { db, deliver } = await createContext();
    await deliver(event("bounced", "e1"));
    const cleanUpAfter = (days: number) =>
      runExpirationCleanup(
        { db, messageBucket: { delete: async () => {} } },
        { now: () => new Date(now.getTime() + days * 24 * 60 * 60 * 1000) },
      );
    await cleanUpAfter(30);
    expect(await db.select().from(deliveryEvent).where(eq(deliveryEvent.id, "e1"))).toHaveLength(1);
    await cleanUpAfter(36);
    expect(await db.select().from(deliveryEvent)).toEqual([]);
  });
});
