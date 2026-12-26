import { EmailRefusedError, type PersonalEmail, type SendPersonalEmail } from "../personal";
import type { Email, SendEmail } from "../types";

/** The part of a Worker's `send_email` binding that sending needs. */
export interface CloudflareEmailBinding {
  send(
    email: PersonalEmail | (Email & { from: { name: string; email: string } }),
  ): Promise<unknown>;
}

function errorCode(error: unknown): string | null {
  return error instanceof Error && "code" in error ? String(error.code) : null;
}

export function createCloudflareSender(binding: CloudflareEmailBinding, from: string): SendEmail {
  return async (email) => {
    try {
      await binding.send({ ...email, from: { name: "Nymveil", email: from } });
    } catch (error) {
      // Only the code: this ends up in logs, and the message can contain addresses.
      throw new Error(`Email was not sent (${errorCode(error) ?? "unknown"}).`);
    }
  };
}

export function createCloudflarePersonalSender(binding: CloudflareEmailBinding): SendPersonalEmail {
  return async (email) => {
    try {
      const { messageId } = ((await binding.send(email)) ?? {}) as { messageId?: string };
      return messageId ?? null;
    } catch (error) {
      const code = errorCode(error);
      // Every other code names a reason for refusing it. This one says only that something broke.
      if (code?.startsWith("E_") && code !== "E_INTERNAL_SERVER_ERROR") {
        throw new EmailRefusedError(code);
      }
      throw new Error(`Email may not have been sent (${code ?? "unknown"}).`);
    }
  };
}
