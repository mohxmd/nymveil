import { NymveilError } from "./errors";
import { MAX_LOCAL_PART_LENGTH } from "./rules";

const MIN_SHARED_NAME_LENGTH = 3;

const chosenNamePattern = /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/;

/** Compared without separators, so `no-reply` is listed once as `noreply`. */
const reservedNames = new Set(
  [
    // Mailboxes that belong to whoever runs the domain (RFC 2142, and what mail software uses).
    "abuse admin administrator daemon dmarc donotreply hostmaster info mailerdaemon noc noreply",
    "postmaster root security ssladmin sysadmin webmaster www",
    // Names that would pass as the service itself.
    "account accounts billing compliance contact hello help helpdesk hr invoice jobs legal mail",
    "marketing notifications official payments press privacy sales staff support team verify",
    // Brands that phishing often imitates.
    "amazon anthropic apple bankofamerica binance chase coinbase dhl discord facebook fedex github",
    "google instagram linkedin mastercard meta microsoft netflix openai paypal stripe telegram visa",
    "whatsapp",
  ].flatMap((line) => line.split(" ")),
);

export function normalizeChosenName(value: string): string {
  const name = value.trim().toLowerCase();
  if (name.length > MAX_LOCAL_PART_LENGTH || !chosenNamePattern.test(name)) {
    throw new NymveilError(
      "invalid_input",
      "Use letters and numbers in the name, with single dots, hyphens or underscores between them.",
    );
  }
  return name;
}

/** Shared domains need this because their addresses look like they come from the operator. */
export function checkSharedName(name: string): void {
  const plain = name.replace(/[._-]/g, "");
  if (plain.length < MIN_SHARED_NAME_LENGTH) {
    throw new NymveilError(
      "invalid_input",
      `Names on shared domains need at least ${MIN_SHARED_NAME_LENGTH} letters or numbers.`,
    );
  }
  if (reservedNames.has(plain) || plain.includes("nymveil")) {
    throw new NymveilError("invalid_input", "That name is reserved on shared domains.");
  }
}
