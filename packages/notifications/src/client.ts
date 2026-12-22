import { NoNotificationChannelsError, NotificationConfigurationError } from "./errors";
import { toNotificationFailure } from "./failures";
import type { NotificationProvider } from "./providers/base";
import type { DiscordProviderConfig } from "./providers/discord";
import { DiscordProvider } from "./providers/discord";
import type { EmailProviderConfig } from "./providers/email";
import { EmailProvider } from "./providers/email";
import type { SlackProviderConfig } from "./providers/slack";
import { SlackProvider } from "./providers/slack";
import type { TelegramProviderConfig } from "./providers/telegram";
import { TelegramProvider } from "./providers/telegram";
import type { WebhookProviderConfig } from "./providers/webhook";
import { WebhookProvider } from "./providers/webhook";
import type {
  NotificationChannel,
  NotificationDeliveryOptions,
  NotificationOptions,
  NotificationPayload,
  NotificationResult,
} from "./types";

export interface NotificationClientConfig {
  defaultChannels?: NotificationChannel[];
  defaultRetries?: number;
  defaultRetryDelay?: number;
  defaultTimeout?: number;
  discord?: DiscordProviderConfig;
  email?: EmailProviderConfig;
  providers?: Record<string, NotificationProvider>;
  slack?: SlackProviderConfig;
  telegram?: TelegramProviderConfig;
  webhook?: WebhookProviderConfig;
}

export class NotificationClient {
  private readonly providers: Map<NotificationChannel, NotificationProvider>;
  private readonly defaultChannels: NotificationChannel[];

  constructor(config: NotificationClientConfig = {}) {
    this.providers = new Map();

    const defaults = {
      timeout: config.defaultTimeout ?? 10_000,
      retries: config.defaultRetries ?? 0,
      retryDelay: config.defaultRetryDelay ?? 1000,
    };

    const withDefaults = <T extends { timeout?: number; retries?: number; retryDelay?: number }>(
      c: T,
    ) => ({
      ...c,
      timeout: c.timeout ?? defaults.timeout,
      retries: c.retries ?? defaults.retries,
      retryDelay: c.retryDelay ?? defaults.retryDelay,
    });

    if (config.slack) {
      this.providers.set("slack", new SlackProvider(withDefaults(config.slack)));
    }
    if (config.telegram) {
      this.providers.set("telegram", new TelegramProvider(withDefaults(config.telegram)));
    }
    if (config.email) {
      this.providers.set("email", new EmailProvider(withDefaults(config.email)));
    }
    if (config.webhook) {
      this.providers.set("webhook", new WebhookProvider(withDefaults(config.webhook)));
    }
    if (config.discord) {
      this.providers.set("discord", new DiscordProvider(withDefaults(config.discord)));
    }

    for (const [channel, provider] of Object.entries(config.providers ?? {})) {
      if (!channel.trim()) {
        throw new NotificationConfigurationError("Custom provider channel cannot be empty");
      }
      if (this.providers.has(channel as NotificationChannel)) {
        throw new NotificationConfigurationError(
          `Provider for channel '${channel}' is already configured`,
        );
      }
      if (!provider || typeof provider.send !== "function") {
        throw new NotificationConfigurationError(
          `Provider for channel '${channel}' must implement send()`,
        );
      }
      this.providers.set(channel as NotificationChannel, provider);
    }

    this.defaultChannels = [...new Set(config.defaultChannels ?? [])];
  }

  async send(
    payload: NotificationPayload,
    options?: NotificationOptions,
  ): Promise<NotificationResult[]> {
    const channels = [
      ...new Set(options?.channels !== undefined ? options.channels : this.defaultChannels),
    ];
    const deliveryOptions: NotificationDeliveryOptions | undefined = options
      ? {
          retries: options.retries,
          retryDelay: options.retryDelay,
          timeout: options.timeout,
        }
      : undefined;

    if (channels.length === 0) {
      throw new NoNotificationChannelsError();
    }

    const results = await Promise.allSettled(
      channels.map((channel) => {
        const provider = this.providers.get(channel);
        if (!provider) {
          return Promise.resolve({
            success: false,
            channel,
            error: `Provider for channel '${channel}' not configured`,
            failure: { kind: "configuration" },
          } satisfies NotificationResult);
        }

        return provider.send(payload, deliveryOptions);
      }),
    );

    return channels.map((channel, index) => {
      const result = results[index];
      if (!result) {
        return {
          success: false,
          channel,
          error: "Notification provider returned no result",
          failure: { kind: "unknown" },
        } satisfies NotificationResult;
      }
      if (result.status === "fulfilled") {
        return { ...result.value, channel };
      }
      return {
        success: false,
        channel,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
        failure: toNotificationFailure(result.reason),
      } satisfies NotificationResult;
    });
  }

  sendToChannel(
    channel: NotificationChannel,
    payload: NotificationPayload,
    options?: NotificationDeliveryOptions,
  ): Promise<NotificationResult> {
    const provider = this.providers.get(channel);
    if (!provider) {
      return Promise.resolve({
        success: false,
        channel,
        error: `Provider for channel '${channel}' not configured`,
        failure: { kind: "configuration" },
      });
    }

    return provider.send(payload, options).then((result) => ({ ...result, channel }));
  }

  hasChannel(channel: NotificationChannel): boolean {
    return this.providers.has(channel);
  }

  getConfiguredChannels(): NotificationChannel[] {
    return Array.from(this.providers.keys());
  }
}
