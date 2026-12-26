/** An email a person wrote, sent from their own address. */
export interface PersonalEmail {
  from: string;
  to: string;
  subject: string;
  text: string;
  headers: Record<string, string>;
}

/**
 * Sends one email. Throws `EmailRefusedError` when it certainly did not leave. After any other
 * error it may have, so sending it again could deliver it twice.
 */
export type SendPersonalEmail = (email: PersonalEmail) => Promise<void>;

/** The provider turned the email down, so it certainly did not leave. */
export class EmailRefusedError extends Error {
  constructor(readonly code: string) {
    super(`Email was not sent (${code}).`);
    this.name = "EmailRefusedError";
  }
}
