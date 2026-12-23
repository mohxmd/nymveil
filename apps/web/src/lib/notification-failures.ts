import type { NotificationFailureCode } from "#lib/api/types.ts";

/** What went wrong and what to do about it. */
export const failureMessages: Record<NotificationFailureCode, string> = {
  configuration_error: "The token or URL doesn't work. Delete the destination and add it again.",
  provider_rejected:
    "The service refused the message. Check the chat ID or URL. On Telegram, message your bot first.",
  provider_rate_limited: "The service got too many messages at once.",
  provider_timeout: "The service took too long to answer.",
  provider_unavailable: "The service was down.",
  transport_error: "The service couldn't be reached.",
  unknown: "Something went wrong.",
};
