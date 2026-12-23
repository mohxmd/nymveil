import type { DestinationCredentialStore } from "#modules/destination/credentials";
import {
  discordDestinationConfiguration,
  telegramDestinationConfiguration,
  webhookDestinationConfiguration,
} from "#modules/destination/provider-config";
import type { DestinationTester } from "#modules/destination/service";
import type { NotificationFailureCode, DestinationRecord } from "@nymveil/core";
import {
  NotificationClient,
  type NotificationFailureKind,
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
  return (event, destination, delivery) =>
    deliver(credentials, destination, {
      payload: { ...toNotificationPayload(event, destination), id: delivery.id },
      webhookBody: toWebhookEvent(event, destination),
    });
}

/** Sends a sample notification, so users can check a destination before mail depends on it. */
export function createTestNotifier(
  credentials: Pick<DestinationCredentialStore, "get">,
  now: () => Date = () => new Date(),
): DestinationTester {
  return (destination) =>
    deliver(credentials, destination, {
      payload: {
        id: crypto.randomUUID(),
        title: "Test notification",
        message: "This destination works. New mail will show up here.",
      },
      // Its own type, so a receiver never mistakes it for real mail.
      webhookBody: { type: "destination.test", timestamp: now().toISOString(), data: {} },
    });
}

async function deliver(
  credentials: Pick<DestinationCredentialStore, "get">,
  destination: DestinationRecord,
  content: { payload: NotificationPayload; webhookBody: Record<string, unknown> },
): Promise<NotificationFailureCode | null> {
  const client = await createClient(credentials, destination, content.webhookBody);
  if (!client) return "configuration_error";

  const [result] = await client.send(content.payload, { channels: [destination.provider] });
  if (!result) return "provider_rejected";
  return result.success ? null : classifyFailure(result);
}

/**
 * Builds a client from a destination's decrypted credentials. Stored configs are
 * re-validated because they may predate the current schema; invalid ones resolve to `null`.
 */
async function createClient(
  credentials: Pick<DestinationCredentialStore, "get">,
  destination: DestinationRecord,
  webhookBody: Record<string, unknown>,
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
      return new NotificationClient({
        ...retryPolicy,
        webhook: { ...parsed.data, transformPayloadAction: () => webhookBody },
      });
    }
    default:
      return null;
  }
}

const failureCodes = {
  configuration: "configuration_error",
  rejected: "provider_rejected",
  rate_limited: "provider_rate_limited",
  timeout: "provider_timeout",
  unavailable: "provider_unavailable",
  network: "transport_error",
  unknown: "unknown",
} as const satisfies Record<NotificationFailureKind, NotificationFailureCode>;

export function classifyFailure(result: NotificationResult): NotificationFailureCode {
  return failureCodes[result.failure?.kind ?? "unknown"];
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
