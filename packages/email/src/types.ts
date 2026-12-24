export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/** Sends one email, or throws. Each provider is a function that returns one of these. */
export type SendEmail = (email: Email) => Promise<void>;
