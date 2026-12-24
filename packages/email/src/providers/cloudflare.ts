import type { Email, SendEmail } from "../types";

/** The part of a Worker's `send_email` binding that sending needs. */
export interface CloudflareEmailBinding {
  send(email: Email & { from: { name: string; email: string } }): Promise<unknown>;
}

export function createCloudflareSender(binding: CloudflareEmailBinding, from: string): SendEmail {
  return async (email) => {
    try {
      await binding.send({ ...email, from: { name: "Nymveil", email: from } });
    } catch (error) {
      // Only the code: this ends up in logs, and the message can contain addresses.
      const code = error instanceof Error && "code" in error ? String(error.code) : "unknown";
      throw new Error(`Email was not sent (${code}).`);
    }
  };
}
