import { NotificationHttpError } from "../errors";
import { toNotificationFailure } from "../failures";
import type {
  NotificationDeliveryOptions,
  NotificationPayload,
  NotificationResult,
  SlackPayload,
} from "../types";
import { BaseProvider } from "./base";
import { formatMetadataLabel, isUserFacingMetadata, truncate } from "./payload-utils";

const MAX_HEADER_LENGTH = 150;
const MAX_MESSAGE_LENGTH = 2900;
const MAX_FIELD_LENGTH = 1900;
const MAX_FIELDS_PER_SECTION = 10;
const MAX_BLOCKS = 50;

// mrkdwn turns `<url|text>` into a disguised link and `<!channel>` into a mention,
// so untrusted text escapes the three characters Slack reserves.
function escapeMrkdwn(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

// Truncating escaped text can cut an entity in half; drop the fragment.
const PARTIAL_ENTITY = /&[a-z]{0,3}…$/;

function truncateMrkdwn(value: string, maxLength: number): string {
  return truncate(value, maxLength).replace(PARTIAL_ENTITY, "…");
}

export interface SlackBlockOptions {
  /** Send payload text as Slack mrkdwn instead of escaping it. */
  markdown?: boolean;
}

export function buildSlackBlocks(
  payload: NotificationPayload,
  { markdown = false }: SlackBlockOptions = {},
): NonNullable<SlackPayload["blocks"]> {
  const text = markdown ? (value: string) => value : escapeMrkdwn;
  const blocks: NonNullable<SlackPayload["blocks"]> = [
    {
      type: "header",
      text: {
        type: "plain_text",
        text: truncate(payload.title, MAX_HEADER_LENGTH),
      },
    },
    {
      type: "section",
      text: {
        type: "mrkdwn",
        text: truncateMrkdwn(text(payload.message), MAX_MESSAGE_LENGTH),
      },
    },
  ];
  const elevatedPriority =
    payload.priority && payload.priority !== "normal" ? payload.priority : null;
  const metadataSectionLimit = MAX_BLOCKS - blocks.length - (elevatedPriority ? 1 : 0);
  const metadataFieldLimit = metadataSectionLimit * MAX_FIELDS_PER_SECTION;

  const metadataFields = payload.metadata
    ? Object.entries(payload.metadata)
        .filter(([key]) => isUserFacingMetadata(key))
        .slice(0, metadataFieldLimit)
        .map(([key, value]) => ({
          type: "mrkdwn" as const,
          text: truncateMrkdwn(
            `*${text(formatMetadataLabel(key))}*\n${text(String(value))}`,
            MAX_FIELD_LENGTH,
          ),
        }))
    : [];
  for (let index = 0; index < metadataFields.length; index += MAX_FIELDS_PER_SECTION) {
    blocks.push({
      type: "section",
      fields: metadataFields.slice(index, index + MAX_FIELDS_PER_SECTION),
    });
  }

  if (elevatedPriority) {
    blocks.push({
      type: "context",
      elements: [
        {
          type: "mrkdwn",
          text: `Priority: *${elevatedPriority.toUpperCase()}*`,
        },
      ],
    });
  }

  return blocks.slice(0, MAX_BLOCKS);
}

export interface SlackProviderConfig {
  channel?: string;
  iconEmoji?: string;
  iconUrl?: string;
  markdown?: boolean;
  retries?: number;
  retryDelay?: number;
  timeout?: number;
  username?: string;
  webhookUrl: string;
}

export class SlackProvider extends BaseProvider {
  private readonly webhookUrl: string;
  private readonly channel?: string;
  private readonly username?: string;
  private readonly iconEmoji?: string;
  private readonly iconUrl?: string;
  private readonly markdown: boolean;

  constructor(config: SlackProviderConfig) {
    super({
      timeout: config.timeout,
      retries: config.retries,
      retryDelay: config.retryDelay,
    });
    this.webhookUrl = config.webhookUrl;
    this.channel = config.channel;
    this.username = config.username;
    this.iconEmoji = config.iconEmoji;
    this.iconUrl = config.iconUrl;
    this.markdown = config.markdown ?? false;
  }

  async send(
    payload: NotificationPayload,
    options?: NotificationDeliveryOptions,
  ): Promise<NotificationResult> {
    if (!this.webhookUrl) {
      return {
        success: false,
        channel: "slack",
        error: "Slack webhook URL not configured",
        failure: { kind: "configuration" },
      };
    }

    try {
      const slackPayload = this.buildPayload(payload);
      const response = await this.withRetry(async () => {
        const res = await this.fetchWithTimeout(
          this.webhookUrl,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(slackPayload),
          },
          options?.timeout,
        );

        if (!res.ok) {
          const text = await res.text().catch(() => "Unable to read response");
          throw new NotificationHttpError(
            `Slack API error: ${res.status} ${res.statusText} - ${text.slice(0, 200)}`,
            res.status,
          );
        }

        return res;
      }, options);

      return {
        success: true,
        channel: "slack",
        response: {
          status: response.status,
          statusText: response.statusText,
        },
      };
    } catch (error) {
      return {
        success: false,
        channel: "slack",
        error: error instanceof Error ? error.message : String(error),
        failure: toNotificationFailure(error),
      };
    }
  }

  private buildPayload(payload: NotificationPayload): SlackPayload {
    return {
      blocks: buildSlackBlocks(payload, { markdown: this.markdown }),
      text: truncate(payload.title, MAX_MESSAGE_LENGTH),
      ...(this.channel && { channel: this.channel }),
      ...(this.username && { username: this.username }),
      ...(this.iconEmoji && { icon_emoji: this.iconEmoji }),
      ...(this.iconUrl && { icon_url: this.iconUrl }),
    };
  }
}
