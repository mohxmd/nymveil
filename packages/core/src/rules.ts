import { NymveilError } from "./errors";
import { isAgent, type Caller, type DestinationProvider, type IdentityRecord } from "./types";

export const MAX_LABEL_LENGTH = 120;
export const MAX_LOCAL_PART_LENGTH = 64;
export const MAX_IDENTITY_ADDRESS_LENGTH = 254;
export const MAX_DESTINATION_TARGET_LENGTH = 256;
export const MAX_ADDRESS_ALLOCATION_ATTEMPTS = 5;

/** Agents create an address per task and rarely clean up, so theirs end on their own. */
export const AGENT_IDENTITY_LIFETIME_HOURS = 24;

const localPartPattern = /^[a-z0-9](?:[a-z0-9.!#$%&'*+\-/=?^_`{|}~]*[a-z0-9])?$/;
const hostnameLabelPattern = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const localPartAlphabet = "abcdefghijklmnopqrstuvwxyz0123456789";

export function normalizeRequiredId(value: string, field: string): string {
  const normalized = value.trim();

  if (!normalized) {
    throw new NymveilError("invalid_input", `${field} is required.`);
  }

  return normalized;
}

export function normalizeLabel(value: string): string {
  const normalized = value.trim().replace(/\s+/g, " ");

  if (!normalized || normalized.length > MAX_LABEL_LENGTH) {
    throw new NymveilError(
      "invalid_input",
      `Label must contain between 1 and ${MAX_LABEL_LENGTH} characters.`,
    );
  }

  return normalized;
}

export function normalizeHostname(value: string): string {
  const hostname = value.trim().toLowerCase().replace(/\.$/, "");
  const labels = hostname.split(".");

  if (
    hostname.length < 3 ||
    hostname.length > 253 ||
    labels.length < 2 ||
    labels.some((label) => label.length > 63 || !hostnameLabelPattern.test(label))
  ) {
    throw new NymveilError("invalid_input", "The domain hostname is invalid.");
  }

  return hostname;
}

export function normalizeLocalPart(value: string): string {
  const localPart = value.trim().toLowerCase();

  if (
    localPart.length === 0 ||
    localPart.length > MAX_LOCAL_PART_LENGTH ||
    !localPartPattern.test(localPart)
  ) {
    throw new NymveilError("invalid_input", "The identity local part is invalid.");
  }

  return localPart;
}

export function normalizeAddress(value: string): string {
  const address = value.trim().toLowerCase();
  const separator = address.lastIndexOf("@");
  const localPart = separator === -1 ? "" : address.slice(0, separator);
  const hostname = separator === -1 ? "" : address.slice(separator + 1);
  const normalized = `${normalizeLocalPart(localPart)}@${normalizeHostname(hostname)}`;

  if (normalized.length > MAX_IDENTITY_ADDRESS_LENGTH) {
    throw new NymveilError("invalid_input", "The identity address is too long.");
  }

  return normalized;
}

export function normalizeExpiration(expiresAt: Date | null | undefined, now: Date): Date | null {
  if (expiresAt == null) {
    return null;
  }

  if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime()) || expiresAt <= now) {
    throw new NymveilError("invalid_input", "Expiration must be a future date.");
  }

  return new Date(expiresAt);
}

/** When a new identity expires. `null` keeps it until torched; `undefined` means nobody chose. */
export function resolveIdentityExpiration(
  requested: Date | null | undefined,
  caller: Caller,
  now: Date,
): Date | null {
  if (requested === undefined && isAgent(caller)) {
    return new Date(now.getTime() + AGENT_IDENTITY_LIFETIME_HOURS * 60 * 60 * 1000);
  }
  return normalizeExpiration(requested, now);
}

export function hasExpired(identity: Pick<IdentityRecord, "expiresAt">, now: Date): boolean {
  return identity.expiresAt !== null && identity.expiresAt <= now;
}

export function isRoutable(
  identity: Pick<IdentityRecord, "status" | "expiresAt">,
  now: Date,
): boolean {
  return identity.status === "active" && !hasExpired(identity, now);
}

/** Generates a random 10-character lowercase alphanumeric local part without modulo bias. */
export function generateLocalPart(length = 10): string {
  const result: string[] = [];
  const maxUnbiasedByte = 256 - (256 % localPartAlphabet.length);

  while (result.length < length) {
    const bytes = new Uint8Array(length);
    crypto.getRandomValues(bytes);

    for (const byte of bytes) {
      if (byte >= maxUnbiasedByte) {
        continue;
      }

      result.push(localPartAlphabet[byte % localPartAlphabet.length] as string);
      if (result.length === length) {
        break;
      }
    }
  }

  return result.join("");
}

export function normalizeDestinationTargetRef(
  provider: DestinationProvider,
  value: string | null | undefined,
): string | null {
  if (value !== undefined && value !== null && typeof value !== "string") {
    throw new NymveilError("invalid_input", "Destination target reference is invalid.");
  }

  const targetRef = value?.trim() || null;

  if (targetRef && targetRef.length > MAX_DESTINATION_TARGET_LENGTH) {
    throw new NymveilError("invalid_input", "Destination target reference is invalid.");
  }

  if (provider === "inbox") {
    if (targetRef !== null) {
      throw new NymveilError("invalid_input", "Inbox destinations cannot have a target reference.");
    }

    return null;
  }

  if (targetRef === null) {
    throw new NymveilError("invalid_input", "External destinations require a target reference.");
  }

  return targetRef;
}
