import type { DestinationCredentialStore } from "#modules/destination/credentials";
import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
} from "#modules/destination/provider-config";
import type { DeliveryFailureCode, DestinationRecord } from "@nymveil/core";
import {
  NotificationClient,
  type NotificationPayload,
  type NotificationResult,
} from "@nymveil/notifications";

const retryPolicy = {
  defaultRetries: 2,
  defaultRetryDelay: 250,
  defaultTimeout: 5_000,
} as const;

export interface DeliveryEvent {
  identityAddress: string;
  identityLabel: string;
  receivedAt: Date;
  sender?: string | null;
  subject?: string | null;
}

/** Sends one event to one destination. Resolves `null` on success, otherwise why it failed. */
export type DestinationNotifier = (
  event: DeliveryEvent,
  destination: DestinationRecord,
) => Promise<DeliveryFailureCode | null>;

export function createDestinationNotifier(
  credentials: Pick<DestinationCredentialStore, "get">,
): DestinationNotifier {
  return async (event, destination) => {
    const client = await createClient(destination, credentials);
    if (!client) return "configuration_error";

    const [result] = await client.send(toNotificationPayload(event), {
      channels: [destination.provider],
    });
    if (!result) return "provider_rejected";
    return result.success ? null : classifyFailure(result);
  };
}

/**
 * Builds a client from a destination's decrypted credentials. Stored configs are
 * re-validated because they may predate the current schema; invalid ones resolve to `null`.
 */
async function createClient(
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
    default:
      return null;
  }
}

/** Best-effort classification of provider error text into a stable, storable code. */
export function classifyFailure(result: NotificationResult): DeliveryFailureCode {
  const error = result.error?.toLowerCase() ?? "";

  if (error.includes("not configured") || error.includes("configuration")) {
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
export function toNotificationPayload(event: DeliveryEvent): NotificationPayload {
  return {
    title: "New email received",
    message: `A message was received for ${event.identityLabel} (${event.identityAddress}).`,
    metadata: {
      address: event.identityAddress,
      ...(event.sender && { sender: event.sender }),
      ...(event.subject && { subject: event.subject }),
      receivedAt: event.receivedAt.toISOString(),
    },
  };
}
