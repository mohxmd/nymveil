import type { DestinationCredentialStore } from "#modules/destination/credentials";
import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
  webhookDestinationConfiguration,
} from "#modules/destination/provider-config";
import type { NotificationFailureCode, DestinationRecord } from "@nymveil/core";
import {
  NotificationClient,
  type NotificationPayload,
  type NotificationResult,
} from "@nymveil/notifications";

import type { DestinationNotifier, NotificationEvent, NotificationRequest } from "./types";

const retryPolicy = {
  defaultRetries: 2,
  defaultRetryDelay: 250,
  defaultTimeout: 5_000,
} as const;

export function createDestinationNotifier(
  credentials: Pick<DestinationCredentialStore, "get">,
): DestinationNotifier {
  return async (event, destination, delivery) => {
    const client = await createClient(event, destination, credentials);
    if (!client) return "configuration_error";

    const payload = { ...toNotificationPayload(event, destination), id: delivery.id };
    const [result] = await client.send(payload, { channels: [destination.provider] });
    if (!result) return "provider_rejected";
    return result.success ? null : classifyFailure(result);
  };
}

/**
 * Builds a client from a destination's decrypted credentials. Stored configs are
 * re-validated because they may predate the current schema; invalid ones resolve to `null`.
 */
async function createClient(
  event: NotificationRequest,
  destination: DestinationRecord,
  credentials: Pick<DestinationCredentialStore, "get">,
): Promise<NotificationClient | null> {
  if (!destination.targetRef) return null;

  switch (destination.provider) {
    case "discord": {
      const parsed = discordDestinationConfiguration.safeParse(
        await credentials.get(destination.id),
      );
      if (!parsed.success) return null;
      return new NotificationClient({ ...retryPolicy, discord: parsed.data });
    }
    case "telegram": {
      const parsed = telegramDestinationConfiguration.safeParse(
        await credentials.get(destination.id),
      );
      if (!parsed.success) return null;
      return new NotificationClient({
        ...retryPolicy,
        telegram: { ...parsed.data, chatId: destination.targetRef },
      });
    }
    case "webhook": {
      const parsed = webhookDestinationConfiguration.safeParse(
        await credentials.get(destination.id),
      );
      if (!parsed.success) return null;
      const body = toWebhookEvent(event, destination);
      return new NotificationClient({
        ...retryPolicy,
        webhook: { ...parsed.data, transformPayloadAction: () => body },
      });
    }
    default:
      return null;
  }
}

/** Best-effort classification of provider error text into a stable, storable code. */
export function classifyFailure(result: NotificationResult): NotificationFailureCode {
  const error = result.error?.toLowerCase() ?? "";

  if (
    error.includes("not configured") ||
    error.includes("configuration") ||
    error.includes("blocked")
  ) {
    return "configuration_error";
  }
  if (error.includes("rate") || error.includes("429")) {
    return "provider_rate_limited";
  }
  if (error.includes("timeout")) {
    return "provider_timeout";
  }
  if (error.includes("unavailable") || error.includes("503")) {
    return "provider_unavailable";
  }
  if (error.includes("reject") || error.includes("invalid")) {
    return "provider_rejected";
  }
  return "transport_error";
}

/** Metadata only: never includes the message body. */
export function toNotificationPayload(
  event: NotificationEvent,
  destination: Pick<DestinationRecord, "includeVerificationCode">,
): NotificationPayload {
  const code = destination.includeVerificationCode ? event.verificationCode : null;
  return {
    title: "New email received",
    message: `A message was received for ${event.identityLabel} (${event.identityAddress}).`,
    metadata: {
      address: event.identityAddress,
      ...(event.sender && { sender: event.sender }),
      ...(event.subject && { subject: event.subject }),
      ...(code && { code }),
      receivedAt: event.receivedAt.toISOString(),
    },
  };
}

/**
 * The JSON body webhooks receive, in the Standard Webhooks `{ type, timestamp, data }`
 * shape. Metadata only, like the other destinations: never the message body. `from`
 * and `subject` are sender-controlled.
 */
export function toWebhookEvent(
  event: NotificationRequest,
  destination: Pick<DestinationRecord, "includeVerificationCode">,
) {
  return {
    type: "message.received",
    timestamp: event.receivedAt.toISOString(),
    data: {
      identity: {
        id: event.identityId,
        address: event.identityAddress,
        label: event.identityLabel,
      },
      message: {
        from: event.sender ?? null,
        subject: event.subject ?? null,
        receivedAt: event.receivedAt.toISOString(),
      },
      verificationCode: destination.includeVerificationCode
        ? (event.verificationCode ?? null)
        : null,
    },
  };
}
