import { z } from "zod";

export const providers = [
  { value: "telegram", label: "Telegram" },
  { value: "discord", label: "Discord" },
  { value: "webhook", label: "Webhook" },
] as const;

const discordWebhook =
  /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/(\d+)\/[\w-]+$/;

/** The numeric id in a Discord webhook URL, or `undefined` when it isn't one. */
export const discordWebhookId = (url: string) => discordWebhook.exec(url)?.[1];

const label = z.string().trim().min(1, "Enter a label.").max(120, "Use 120 characters or fewer.");

/** One flat form for every provider; only the chosen provider's fields are checked. */
export const createDestinationSchema = z
  .object({
    provider: z.enum(providers.map(({ value }) => value)).default("telegram"),
    label,
    url: z.string().trim().max(2048, "Use 2048 characters or fewer."),
    botToken: z.string().trim().max(512, "Use 512 characters or fewer."),
    chatId: z.string().trim().max(256, "Use 256 characters or fewer."),
    includeVerificationCode: z.boolean(),
  })
  .superRefine(({ provider, url, botToken, chatId }, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: "custom", path: [path], message });

    if (provider === "telegram") {
      if (!/^\d+:[\w-]+$/.test(botToken)) {
        issue("botToken", "Enter the token from BotFather, like 123456:ABC-DEF.");
      }
      if (!/^(-?\d+|@\w+)$/.test(chatId)) {
        issue("chatId", "Enter a number like 123456789, or a channel like @mychannel.");
      }
    }
    if (provider === "discord" && !discordWebhookId(url)) {
      issue("url", "Enter a Discord webhook URL.");
    }
    if (provider === "webhook" && !(URL.canParse(url) && new URL(url).protocol === "https:")) {
      issue("url", "Enter an address that starts with https://.");
    }
  });

export const editDestinationSchema = z.object({
  id: z.string().min(1),
  label,
  includeVerificationCode: z.boolean(),
});
