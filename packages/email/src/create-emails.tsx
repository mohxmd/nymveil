import type { ReactElement } from "react";
import { render } from "react-email";

import ResetPassword from "./emails/reset-password";
import VerifyEmail from "./emails/verify-email";
import type { SendEmail } from "./types";

interface LinkEmail {
  to: string;
  url: string;
}

/**
 * Every email Nymveil sends. Never add a name the user chose: anyone can sign up with someone
 * else's address, so it would let a stranger write to them through Nymveil.
 */
export function createEmails(send: SendEmail) {
  const deliver = async (to: string, subject: string, body: ReactElement) => {
    const [html, text] = await Promise.all([render(body), render(body, { plainText: true })]);
    await send({ to, subject, html, text });
  };

  return {
    sendPasswordReset: ({ to, url }: LinkEmail) =>
      deliver(to, "Reset your Nymveil password", <ResetPassword url={url} />),
    sendVerification: ({ to, url }: LinkEmail) =>
      deliver(to, "Confirm your email for Nymveil", <VerifyEmail url={url} />),
  };
}

export type Emails = ReturnType<typeof createEmails>;
