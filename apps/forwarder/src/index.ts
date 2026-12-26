interface Env {
  NYMVEIL_URL: string;
  FORWARDING_KEY: string;
}

const TIMEOUT_MS = 30_000;

async function isOverLimit(response: Response): Promise<boolean> {
  if (response.status !== 403) return false;
  const body = (await response.json().catch(() => null)) as { error?: { code?: string } } | null;
  return body?.error?.code === "quota_exceeded";
}

/**
 * Passes mail on to Nymveil. Throwing makes Cloudflare answer with a temporary failure, so the
 * sender's mail server keeps the message and tries again. Rejecting is final.
 */
export default {
  async email(message, env) {
    const response = await fetch(new URL("/api/inbound", env.NYMVEIL_URL), {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.FORWARDING_KEY.trim()}`,
        "content-type": "message/rfc822",
        "x-email-from": encodeURIComponent(message.from),
        "x-email-to": encodeURIComponent(message.to),
        "x-email-size": String(message.rawSize),
      },
      body: message.raw,
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    // Not just any success: a wrong address can answer 200 to everything and lose the mail.
    if (response.status === 202) return;

    if (response.status === 413) {
      message.setReject("The message is too large.");
    } else if (await isOverLimit(response)) {
      message.setReject("This address has reached its daily mail limit. Try again tomorrow.");
    } else {
      throw new Error(`Nymveil did not accept the message: HTTP ${response.status}`);
    }
  },
} satisfies ExportedHandler<Env>;
