import { APIError } from "better-auth/api";

import { incrementUsage } from "#modules/usage/counter";
import type { AccountEmails } from "@nymveil/auth";
import { usageDay } from "@nymveil/core";
import type { Database } from "@nymveil/db";
import type { Emails } from "@nymveil/email";

/** Per kind of email and UTC day. Rate limits are per IP, so they don't protect one inbox. */
const MAX_PER_DAY = 5;

/** Account emails, limited per person so nobody can flood someone else's inbox. */
export function createAccountEmails(db: Database, emails: Emails): AccountEmails {
  async function countEmail(userId: string, metric: string) {
    const now = new Date();
    const count = await incrementUsage(db, { userId, metric, period: usageDay(now), now });
    if (count > MAX_PER_DAY) {
      throw new APIError("TOO_MANY_REQUESTS", {
        code: "EMAIL_LIMIT_REACHED",
        message: "Too many emails were sent today.",
      });
    }
  }

  return {
    async sendPasswordReset({ userId, to, url }) {
      await countEmail(userId, "email_password_reset");
      await emails.sendPasswordReset({ to, url });
    },
    async sendVerification({ userId, to, url }) {
      await countEmail(userId, "email_verification");
      await emails.sendVerification({ to, url });
    },
  };
}
