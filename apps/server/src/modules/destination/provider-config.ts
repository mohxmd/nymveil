import { z } from "@hono/zod-openapi";

import { validatePublicUrl } from "@nymveil/notifications";

const DISCORD_WEBHOOK_HOSTS = new Set([
  "discord.com",
  "discordapp.com",
  "canary.discord.com",
  "ptb.discord.com",
]);

/** Restricts outbound webhook calls to Discord's API so stored URLs cannot be used for SSRF. */
const discordWebhookUrl = z.url().refine((value) => {
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    url.port === "" &&
    url.username === "" &&
    url.password === "" &&
    DISCORD_WEBHOOK_HOSTS.has(url.hostname) &&
    url.pathname.startsWith("/api/webhooks/")
  );
}, "A Discord webhook URL is required.");

export const discordDestinationConfiguration = z.object({
  webhookUrl: discordWebhookUrl,
  username: z.string().trim().min(1).max(80).optional(),
});

/**
 * No `parseMode`: messages embed sender-controlled subjects and addresses, so they
 * must be sent as plain text to prevent markup and link injection.
 */
export const telegramDestinationConfiguration = z.object({
  botToken: z
    .string()
    .trim()
    .max(512)
    .regex(/^\d+:[\w-]+$/, "A Telegram bot token is required."),
  disableNotification: z.boolean().optional(),
  messageThreadId: z.number().int().nonnegative().optional(),
  protectContent: z.boolean().optional(),
});

/** Public HTTPS only: payloads can carry codes, and private hosts would allow SSRF. */
const webhookUrl = z
  .url()
  .max(2048)
  .refine((value) => {
    try {
      const url = validatePublicUrl(value);
      return url.protocol === "https:" && url.username === "" && url.password === "";
    } catch {
      return false;
    }
  }, "A public HTTPS URL is required.");

/** What the user sends. The signing secret is generated server-side, never chosen. */
export const webhookDestinationInput = z.object({ url: webhookUrl });

export const webhookDestinationConfiguration = webhookDestinationInput.extend({
  signingSecret: z.string().startsWith("whsec_"),
});
