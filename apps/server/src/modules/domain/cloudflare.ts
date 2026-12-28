import { z } from "zod";

import { NymveilError } from "@nymveil/core";

const API = "https://api.cloudflare.com/client/v4";
const TIMEOUT_MS = 15_000;
/** Cloudflare's code for a domain whose mail goes to another provider. */
const OTHER_MAIL_PROVIDER = 2008;

const envelope = z.object({
  success: z.boolean(),
  result: z.unknown().optional(),
  errors: z.array(z.object({ code: z.number() })).nullish(),
});
const zones = z.array(
  z.object({
    id: z.string().regex(/^[0-9a-f]{32}$/),
    name: z.string(),
    status: z.string(),
    account: z.object({ id: z.string() }),
  }),
);
const routingSettings = z.object({ enabled: z.boolean(), status: z.string().optional() });
const catchAllRule = z.object({
  enabled: z.boolean().optional(),
  actions: z
    .array(z.object({ type: z.string(), value: z.array(z.string()).optional() }))
    .optional(),
});

/** What the domain's catch-all rule does today, when that would be replaced. */
export interface ExistingRule {
  action: string;
  target: string | null;
}

export interface MailRoutingRequest {
  hostname: string;
  /** Used for these requests only: never store or log it. */
  token: string;
  replaceRule: boolean;
}

export interface MailRoutingOptions {
  /** The account and name of the Worker that receives the mail. Unknown in development. */
  accountId?: string;
  workerName?: string;
  fetcher?: (url: string, init: RequestInit) => Promise<Response>;
}

/**
 * Sends all mail of a domain to this Worker, with a token its owner made in Cloudflare. Returns the
 * rule that is in the way, if any. When it returns null, the token could change the domain's mail
 * and Cloudflare serves its DNS, which proves that the domain is theirs.
 */
export function createMailRouting({
  accountId,
  workerName,
  fetcher = (url, init) => fetch(url, init),
}: MailRoutingOptions) {
  return async function routeMail({
    hostname,
    token,
    replaceRule,
  }: MailRoutingRequest): Promise<ExistingRule | null> {
    if (!accountId || !workerName) {
      throw new NymveilError("unavailable", "This works only when Nymveil runs on Cloudflare.");
    }

    async function call<T>(method: string, path: string, schema: z.ZodType<T>, body?: unknown) {
      let status: number;
      let payload: z.infer<typeof envelope> | undefined;
      try {
        const response = await fetcher(`${API}${path}`, {
          method,
          headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          redirect: "manual",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        status = response.status;
        payload = envelope.safeParse(await response.json()).data;
      } catch {
        throw new NymveilError("unavailable", "Cloudflare didn't answer. Try again in a minute.");
      }

      if (payload?.success) {
        const result = schema.safeParse(payload.result);
        if (result.success) return result.data;
      }
      const code = payload?.errors?.[0]?.code;
      if (code === OTHER_MAIL_PROVIDER) {
        throw new NymveilError(
          "conflict",
          `${hostname} already gets its mail somewhere else. Remove its MX records in Cloudflare first, and that mail will stop.`,
        );
      }
      if (status === 401 || status === 403) {
        throw new NymveilError(
          "invalid_input",
          "The token isn't valid or lacks a permission. It needs Zone Settings: Edit and Email Routing Rules: Edit.",
        );
      }
      throw new NymveilError(
        "unavailable",
        `Cloudflare couldn't do this${code ? ` (error ${code})` : ""}. Try again, or set it up by hand.`,
      );
    }

    const found = await call("GET", `/zones?name=${encodeURIComponent(hostname)}`, zones);
    const zone = found.find(({ name }) => name === hostname);
    if (!zone) {
      throw new NymveilError(
        "invalid_input",
        `The token can't reach ${hostname}. Choose that domain when you create the token.`,
      );
    }
    // Anyone can add a domain to their account. It becomes active when its nameservers point there.
    if (zone.status !== "active") {
      throw new NymveilError("conflict", `${hostname} isn't active in Cloudflare yet.`);
    }
    if (zone.account.id !== accountId) {
      throw new NymveilError(
        "conflict",
        `${hostname} is in another Cloudflare account than Nymveil. Use the forwarder instead.`,
      );
    }

    const routing = `/zones/${zone.id}/email/routing`;
    const settings = await call("GET", routing, routingSettings);
    if (!settings.enabled || settings.status !== "ready") {
      await call("POST", `${routing}/dns`, z.unknown(), { name: hostname });
    }

    const rule = await call("GET", `${routing}/rules/catch_all`, catchAllRule);
    const action = rule.enabled ? rule.actions?.[0] : undefined;
    const target = action?.value?.[0] ?? null;
    if (action?.type === "worker" && target === workerName) return null;
    // Dropping is what Cloudflare does with other mail anyway.
    if (action && action.type !== "drop" && !replaceRule) return { action: action.type, target };

    await call("PUT", `${routing}/rules/catch_all`, z.unknown(), {
      name: "Nymveil",
      enabled: true,
      matchers: [{ type: "all" }],
      actions: [{ type: "worker", value: [workerName] }],
    });
    return null;
  };
}

export type MailRouting = ReturnType<typeof createMailRouting>;
