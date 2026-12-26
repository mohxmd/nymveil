import { describe, expect, test } from "bun:test";

import {
  decideInboundRoute,
  getEligibleDestinations,
  type DestinationRecord,
  type DomainRecord,
  type IdentityDestinationRecord,
  type IdentityRecord,
} from "./index";

const now = new Date("2026-08-30T12:00:00.000Z");

const identity: IdentityRecord = {
  id: "identity-1",
  userId: "user-1",
  domainId: "domain-1",
  localPart: "github-k7x2",
  address: "github-k7x2@example.com",
  label: "GitHub",
  status: "active",
  expiresAt: null,
  torchedAt: null,
  createdByApiKeyId: null,
  createdByClientId: null,
  createdByName: null,
  messageRetentionHours: 720,
  createdAt: now,
  updatedAt: now,
};

const domain: DomainRecord = {
  id: "domain-1",
  userId: "user-1",
  hostname: "example.com",
  status: "verified",
  verificationTokenHash: null,
  verifiedAt: now,
  createdAt: now,
  updatedAt: now,
};

function makeDestination(
  id: string,
  provider: DestinationRecord["provider"],
  overrides: Partial<DestinationRecord> = {},
): DestinationRecord {
  return {
    id,
    userId: "user-1",
    provider,
    label: provider,
    targetRef: provider === "inbox" ? null : `${provider}-target-1`,
    enabled: true,
    includeVerificationCode: false,
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function makeRoute(destinationId: string): IdentityDestinationRecord {
  return { identityId: identity.id, destinationId, createdAt: now };
}

describe("routing", () => {
  test("preserves selection order and filters disabled/foreign destinations", () => {
    const inbox = makeDestination("destination-1", "inbox");
    const discord = makeDestination("destination-2", "discord");
    const disabled = makeDestination("destination-3", "telegram", { enabled: false });
    const foreign = makeDestination("destination-4", "discord", { userId: "user-2" });

    expect(
      getEligibleDestinations(
        identity,
        [makeRoute(discord.id), makeRoute(disabled.id), makeRoute(foreign.id), makeRoute(inbox.id)],
        [inbox, discord, disabled, foreign],
        now,
      ),
    ).toEqual([discord, inbox]);
  });

  test("accepts active verified identities with eligible destinations", () => {
    const selected = makeDestination("destination-1", "discord");

    expect(
      decideInboundRoute({
        identity,
        domain,
        routes: [makeRoute(selected.id)],
        destinations: [selected],
        now,
      }),
    ).toEqual({ accepted: true, identity, destinations: [selected] });
  });

  test("rejects missing, expired, torched, unverified, or routeless recipients", () => {
    const selected = makeDestination("destination-1", "discord");
    const routes = [makeRoute(selected.id)];

    expect(
      decideInboundRoute({ identity: null, domain, routes, destinations: [selected], now }),
    ).toEqual({ accepted: false, reason: "identity_not_found" });

    expect(
      decideInboundRoute({
        identity: { ...identity, status: "torched" },
        domain,
        routes,
        destinations: [selected],
        now,
      }),
    ).toEqual({ accepted: false, reason: "identity_torched" });

    expect(
      decideInboundRoute({
        identity: { ...identity, expiresAt: new Date("2026-08-30T11:59:00.000Z") },
        domain,
        routes,
        destinations: [selected],
        now,
      }),
    ).toEqual({ accepted: false, reason: "identity_expired" });

    expect(
      decideInboundRoute({
        identity,
        domain: { ...domain, status: "pending" },
        routes,
        destinations: [selected],
        now,
      }),
    ).toEqual({ accepted: false, reason: "domain_not_usable" });

    expect(
      decideInboundRoute({ identity, domain: null, routes, destinations: [selected], now }),
    ).toEqual({ accepted: false, reason: "domain_not_found" });

    expect(
      decideInboundRoute({
        ownerBlocked: true,
        identity,
        domain,
        routes,
        destinations: [selected],
        now,
      }),
    ).toEqual({ accepted: false, reason: "account_blocked" });

    expect(decideInboundRoute({ identity, domain, routes: [], destinations: [], now })).toEqual({
      accepted: false,
      reason: "no_destinations",
    });
  });
});
