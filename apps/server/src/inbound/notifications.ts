import type { DestinationRecord } from "@nymveil/core";
import {
  NotificationClient,
  type NotificationClientConfig,
  type NotificationPayload,
  type NotificationResult,
} from "@nymveil/notifications";

import type { DestinationCredentialStore } from "../modules/destinations/credentials";
import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
} from "../modules/destinations/provider-config";

export const nymveilNotificationRetryPolicy = {
  defaultRetries: 2,
  defaultRetryDelay: 250,
  defaultTimeout: 5_000,
} as const;

export interface NymveilDeliveryEvent {
  identityAddress: string;
  identityLabel: string;
  receivedAt: Date;
  sender?: string | null;
  subject?: string | null;
}

export interface NymveilNotificationDispatcher {
  dispatch(
    event: NymveilDeliveryEvent,
    destination: DestinationRecord,
  ): Promise<NotificationResult[]>;
}

export type NymveilNotificationClientResolver = (
  destination: DestinationRecord,
) => Promise<Pick<NotificationClient, "send"> | null>;

/** Provider configs must already be validated (see `provider-config.ts`). */
export function createNymveilNotificationClient(
  providers: Pick<NotificationClientConfig, "discord" | "telegram">,
): NotificationClient {
  return new NotificationClient({ ...nymveilNotificationRetryPolicy, ...providers });
}

export function createNymveilNotificationDispatcher(
  resolveClient: NymveilNotificationClientResolver,
): NymveilNotificationDispatcher {
  return {
    async dispatch(event, destination) {
      const client = await resolveClient(destination);
      if (!client) {
        return [
          {
            success: false,
            channel: destination.provider,
            error: `Provider for channel '${destination.provider}' is not configured`,
          },
        ];
      }

      return client.send(toNotificationPayload(event), { channels: [destination.provider] });
    },
  };
}

/**
 * Builds a client from a destination's decrypted credentials. Stored configs are
 * re-validated because they may predate the current schema; invalid ones resolve to `null`.
 */
export function createDestinationNotificationResolver(
  credentials: Pick<DestinationCredentialStore, "get">,
): NymveilNotificationClientResolver {
  return async (destination) => {
    if (!destination.targetRef) return null;

    switch (destination.provider) {
      case "discord": {
        const parsed = discordDestinationConfiguration.safeParse(
          await credentials.get(destination.id),
        );
        return parsed.success ? createNymveilNotificationClient({ discord: parsed.data }) : null;
      }
      case "telegram": {
        const parsed = telegramDestinationConfiguration.safeParse(
          await credentials.get(destination.id),
        );
        return parsed.success
          ? createNymveilNotificationClient({
              telegram: { ...parsed.data, chatId: destination.targetRef },
            })
          : null;
      }
      default:
        return null;
    }
  };
}

/** Metadata only: never includes the message body. */
export function toNotificationPayload(event: NymveilDeliveryEvent): NotificationPayload {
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
