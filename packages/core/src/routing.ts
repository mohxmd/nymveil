import { canUseDomain, noSharedDomains, type SharedDomainPolicy } from "./quotas";
import { hasExpired, isRoutable } from "./rules";
import type {
  DestinationRecord,
  DomainRecord,
  IdentityDestinationRecord,
  IdentityRecord,
} from "./types";

export type InboundRoutingRejectionReason =
  | "invalid_recipient"
  | "identity_not_found"
  | "account_blocked"
  | "domain_not_found"
  | "domain_not_usable"
  | "identity_expired"
  | "identity_torched"
  | "no_destinations"
  | "quota_exceeded";

export type InboundRoutingDecision =
  | {
      readonly accepted: false;
      readonly reason: InboundRoutingRejectionReason;
    }
  | {
      readonly accepted: true;
      readonly identity: IdentityRecord;
      readonly destinations: DestinationRecord[];
    };

/** Returns explicitly selected, enabled destinations owned by the identity's user in selection order. */
export function getEligibleDestinations(
  identity: IdentityRecord,
  routes: readonly IdentityDestinationRecord[],
  destinations: readonly DestinationRecord[],
  now: Date,
): DestinationRecord[] {
  if (!isRoutable(identity, now)) {
    return [];
  }

  const destinationsById = new Map(
    destinations.map((destination) => [destination.id, destination]),
  );
  const selected = new Set<string>();
  const eligible: DestinationRecord[] = [];

  for (const route of routes) {
    if (route.identityId !== identity.id || selected.has(route.destinationId)) {
      continue;
    }

    const destination = destinationsById.get(route.destinationId);
    if (!destination || destination.userId !== identity.userId || !destination.enabled) {
      continue;
    }

    selected.add(destination.id);
    eligible.push(destination);
  }

  return eligible;
}

export interface EvaluateInboundRouteInput {
  readonly ownerBlocked?: boolean;
  readonly identity: IdentityRecord | null;
  readonly domain: DomainRecord | null;
  readonly routes: readonly IdentityDestinationRecord[];
  readonly destinations: readonly DestinationRecord[];
  readonly sharedDomains?: SharedDomainPolicy;
  readonly now?: Date;
}

/**
 * Runs before the untrusted message content is read. Rejection reasons are internal:
 * senders must never see them.
 */
export function decideInboundRoute({
  ownerBlocked = false,
  identity,
  domain,
  routes,
  destinations,
  sharedDomains = noSharedDomains,
  now = new Date(),
}: EvaluateInboundRouteInput): InboundRoutingDecision {
  if (!identity) {
    return { accepted: false, reason: "identity_not_found" };
  }

  if (ownerBlocked) {
    return { accepted: false, reason: "account_blocked" };
  }

  if (identity.status === "torched") {
    return { accepted: false, reason: "identity_torched" };
  }

  if (identity.status === "expired" || hasExpired(identity, now)) {
    return { accepted: false, reason: "identity_expired" };
  }

  if (!domain) {
    return { accepted: false, reason: "domain_not_found" };
  }

  if (!canUseDomain(domain, identity.userId, sharedDomains)) {
    return { accepted: false, reason: "domain_not_usable" };
  }

  const eligibleDestinations = getEligibleDestinations(identity, routes, destinations, now);
  if (eligibleDestinations.length === 0) {
    return { accepted: false, reason: "no_destinations" };
  }

  return {
    accepted: true,
    identity,
    destinations: eligibleDestinations,
  };
}
