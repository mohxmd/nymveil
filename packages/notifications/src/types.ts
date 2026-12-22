export type BuiltInNotificationChannel = "slack" | "discord" | "email" | "telegram" | "webhook";

export type NotificationChannel = BuiltInNotificationChannel | (string & {});

export type NotificationPriority = "low" | "normal" | "high" | "urgent";

export interface NotificationPayload {
  /** Stable id for this notification. Webhooks send it as `webhook-id` so receivers can drop repeats. */
  id?: string;
  message: string;
  metadata?: Record<string, unknown>;
  priority?: NotificationPriority;
  title: string;
}

export type NotificationFailureKind =
  | "configuration"
  | "rejected"
  | "rate_limited"
  | "timeout"
  | "unavailable"
  | "network"
  | "unknown";

export interface NotificationFailure {
  kind: NotificationFailureKind;
  /** The provider's HTTP status, when it answered. */
  status?: number;
}

export interface NotificationResult {
  channel: NotificationChannel;
  /** Human-readable; may contain provider response text. Use `failure` for decisions. */
  error?: string;
  /** Set on every failed result. */
  failure?: NotificationFailure;
  response?: unknown;
  success: boolean;
}

export interface NotificationDeliveryOptions {
  retries?: number;
  retryDelay?: number;
  timeout?: number;
}

export interface NotificationOptions extends NotificationDeliveryOptions {
  channels?: NotificationChannel[];
}

export interface SlackTextElement {
  text: string;
  type: "plain_text" | "mrkdwn";
}

export interface SlackBlock {
  elements?: SlackTextElement[];
  fields?: SlackTextElement[];
  text?: SlackTextElement;
  type: "header" | "section" | "context" | "divider" | "actions";
}

export interface SlackPayload {
  blocks?: SlackBlock[];
  channel?: string;
  icon_emoji?: string;
  icon_url?: string;
  text?: string;
  username?: string;
}

export interface DiscordEmbedField {
  inline?: boolean;
  name: string;
  value: string;
}

export interface DiscordEmbed {
  color?: number;
  description?: string;
  fields?: DiscordEmbedField[];
  footer?: { text: string };
  title?: string;
}

export interface DiscordPayload {
  avatar_url?: string;
  content?: string;
  embeds?: DiscordEmbed[];
  username?: string;
}

export interface EmailPayload {
  from?: string;
  html?: string;
  subject: string;
  text?: string;
  to: string | string[];
}

export interface WebhookPayload {
  body?: unknown;
  headers?: Record<string, string>;
  method?: "GET" | "POST" | "PUT" | "PATCH";
  timeout?: number;
  url: string;
}

export type TelegramParseMode = "HTML" | "MarkdownV2";

export interface TelegramPayload {
  chat_id: number | string;
  disable_notification?: boolean;
  message_thread_id?: number;
  parse_mode?: TelegramParseMode;
  protect_content?: boolean;
  text: string;
}
