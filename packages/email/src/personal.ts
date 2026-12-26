/** An email a person wrote, sent from their own address. */
export interface PersonalEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  headers: Record<string, string>;
}

/**
 * Sends one email and returns the provider's id for it, if it gave one. Throws `EmailRefusedError` when it certainly did not leave. After any other
 * error it may have, so sending it again could deliver it twice.
 */
export type SendPersonalEmail = (email: PersonalEmail) => Promise<string | null>;

/** The provider turned the email down, so it certainly did not leave. */
export class EmailRefusedError extends Error {
  constructor(readonly code: string) {
    super(`Email was not sent (${code}).`);
    this.name = "EmailRefusedError";
  }
}
