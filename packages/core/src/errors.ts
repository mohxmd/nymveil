export const nymveilErrorCodes = [
  "invalid_input",
  "not_found",
  "conflict",
  "invalid_state",
  "unavailable",
] as const;

export type NymveilErrorCode = (typeof nymveilErrorCodes)[number];

/**
 * Expected domain failure. `message` is written for API clients: it must never
 * contain secrets, internal identifiers, or details about other users' data.
 */
export class NymveilError extends Error {
  constructor(
    readonly code: NymveilErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "NymveilError";
  }
}

export function isNymveilError(error: unknown, code?: NymveilErrorCode): error is NymveilError {
  return error instanceof NymveilError && (code === undefined || error.code === code);
}
