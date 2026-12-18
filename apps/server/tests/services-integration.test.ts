import { describe, expect, test } from "bun:test";
import { createDb, deliveryAttempt, destination, identity, user } from "@nymveil/db";

import { createInboundRouter } from "../src/inbound/processor";
import { runExpirationCleanup } from "../src/jobs/cleanup";
import { createDeliveryService } from "../src/modules/deliveries/service";
import { createDestinationCredentialStore } from "../src/modules/destinations/credentials";
import { createDestinationService } from "../src/modules/destinations/service";
import { createDomainService } from "../src/modules/domains/service";
import { createIdentityService } from "../src/modules/identities/service";

const migrations = [
  "0000_identity_model.sql",
  "0001_cloudy_molecule_man.sql",
  "0002_orange_deathbird.sql",
  "0003_dear_plazm.sql",
  "0004_nice_cloak.sql",
] as const;

const now = new Date("2026-08-30T12:00:00.000Z");

function encryptionKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function createTestDb() {
  const db = createDb({ url: "file::memory:" });
  for (const file of migrations) {
    const sql = await Bun.file(
      new URL(`../../../packages/db/src/migrations/${file}`, import.meta.url),
    ).text();
    for (const statement of sql.split("--> statement-breakpoint")) {
      if (statement.trim()) await db.$client.execute(statement);
    }
  }

  await db.insert(user).values({ id: "user-1", name: "Owner", email: "owner@example.com" });
  return db;
}

describe("server services integration", () => {
  test("verifies domains, creates identities, attaches destinations, and routes inbound mail", async () => {
    const db = await createTestDb();
    let current = now;
    const credentials = createDestinationCredentialStore(db, encryptionKey());
    const domains = createDomainService(db, {
      verifier: async () => "verified",
      now: () => current,
      generateToken: () => "verify-token-123456",
    });
    let localPartIndex = 0;
    const identities = createIdentityService(db, {
      now: () => current,
      generateLocalPart: () => (localPartIndex++ === 0 ? "githubk7x2" : "githubk7x3"),
    });
    const destinations = createDestinationService(db, { credentials, now: () => current });
    const deliveries = createDeliveryService(db);

    const provisioned = await domains.create("user-1", "Example.COM.");
    expect(provisioned.domain.status).toBe("pending");

    const verified = await domains.verify("user-1", provisioned.domain.id, "verify-token-123456");
    expect(verified.status).toBe("verified");

    const createdIdentity = await identities.create("user-1", {
      domainId: verified.id,
      label: "GitHub",
      expiresAt: "2026-08-30T13:00:00.000Z",
    });
    expect(createdIdentity.address).toBe("githubk7x2@example.com");

    const permanentIdentity = await identities.create("user-1", {
      domainId: verified.id,
      label: "Permanent",
      expiresAt: null,
    });

    const dash = await destinations.create("user-1", {
      provider: "dashboard",
      label: "Dashboard",
      config: {},
    });
    await destinations.attachToIdentity("user-1", createdIdentity.id, dash.id);

    const router = createInboundRouter(db, () => current);
    const accepted = await router.route({ recipient: "GitHubK7X2@example.com" });
    expect(accepted).toMatchObject({ accepted: true, destinations: [{ id: dash.id }] });

    await db.insert(deliveryAttempt).values({
      id: "attempt-1",
      deliveryKey: "msg-1:dash",
      userId: "user-1",
      identityId: permanentIdentity.id,
      destinationId: dash.id,
      provider: "dashboard",
      status: "succeeded",
      attemptedAt: current,
      completedAt: current,
    });
    expect(await deliveries.listRecentAttempts("user-1", 10)).toHaveLength(1);

    // Advance past expiration and confirm routing rejects + cleanup materializes & purges.
    current = new Date("2026-10-01T12:00:00.000Z");
    expect(await router.route({ recipient: createdIdentity.address })).toEqual({
      accepted: false,
      reason: "identity_expired",
    });

    const firstCleanup = await runExpirationCleanup(db, { now: () => current });
    expect(firstCleanup).toEqual({
      expiredIdentityCount: 1,
      deletedIdentityCount: 1,
      deletedDeliveryMetadataCount: 1,
    });
    expect(await db.select().from(identity)).toHaveLength(1);
    expect(await db.select().from(destination)).toHaveLength(1);
  });
});
