import {
  and,
  count,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
  type SQLWrapper,
} from "drizzle-orm";
import PostalMime, { type Attachment, type Email } from "postal-mime";

import {
  decodeBase64Url,
  encodeBase64,
  encodeBase64Url,
  encodeUtf8,
  lazyAesGcmKey,
  open,
  unpackSealedBox,
} from "#lib/crypto";
import { identitiesVisibleTo } from "#modules/identity/access";
import {
  extractVerificationDetails,
  normalizeRequiredId,
  NymveilError,
  parseMessageSearch,
  type Caller,
  type MessageContent,
  type MessageDirection,
  type MessageRecord,
} from "@nymveil/core";
import { identity, message, type Database } from "@nymveil/db";

import type { MessageModel } from "./model";
import { fetchRemoteImages } from "./remote-images";
import { sanitizeEmailHtml } from "./sanitize";

/** The part of an R2 bucket that reading and deleting need; `R2Bucket` satisfies it. */
export interface MessageBucket {
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
  delete(keys: string | string[]): Promise<void>;
}

export interface MessageServiceOptions {
  bucket: MessageBucket;
  /** Base64 32-byte `MESSAGE_ENCRYPTION_KEY`, the same key the inbound pipeline seals with. */
  encryptionKey: string | undefined;
  fetchImages?: typeof fetchRemoteImages;
  now?: () => Date;
}

const INLINE_IMAGE_TYPE = /^image\/(png|gif|jpe?g|webp|bmp)$/i;

const messageNotFound = () => new NymveilError("not_found", "The requested message was not found.");
const messageContentUnavailable = () =>
  new NymveilError("unavailable", "Message content is temporarily unavailable.");
const invalidCursor = () => new NymveilError("invalid_input", "The message cursor is invalid.");

function encodeCursor(record: MessageRecord): string {
  return encodeBase64Url(encodeUtf8(JSON.stringify([record.createdAt.getTime(), record.id])));
}

function decodeCursor(cursor: string): { createdAt: Date; id: string } {
  try {
    const value: unknown = JSON.parse(new TextDecoder().decode(decodeBase64Url(cursor)));
    if (
      Array.isArray(value) &&
      value.length === 2 &&
      Number.isSafeInteger(value[0]) &&
      typeof value[1] === "string"
    ) {
      return { createdAt: new Date(value[0] as number), id: value[1] };
    }
  } catch {
    // Falls through to the same error as a well-formed but wrong cursor.
  }
  throw invalidCursor();
}

/** Case-insensitive. Not `LIKE`: D1 caps its patterns at 50 bytes. */
function contains(text: SQLWrapper, value: string) {
  return sql`instr(lower(${text}), lower(${value})) > 0`;
}

function attachmentBytes(attachment: Attachment): Uint8Array {
  const { content } = attachment;
  if (typeof content === "string") return encodeUtf8(content);
  return content instanceof Uint8Array ? content : new Uint8Array(content);
}

function sanitizeHtml(
  email: Email,
  html: string,
  resolveRemoteImage?: (url: string) => string | null,
) {
  const inlineImages = new Map<string, string>();
  for (const attachment of email.attachments) {
    const contentId = attachment.contentId?.replace(/^<|>$/g, "");
    if (contentId && INLINE_IMAGE_TYPE.test(attachment.mimeType)) {
      const data = encodeBase64(attachmentBytes(attachment));
      inlineImages.set(contentId, `data:${attachment.mimeType.toLowerCase()};base64,${data}`);
    }
  }

  return sanitizeEmailHtml(html, {
    resolveContentId: (contentId) => inlineImages.get(contentId) ?? null,
    resolveRemoteImage,
  });
}

export function createMessageService(db: Database, options: MessageServiceOptions) {
  const fetchImages = options.fetchImages ?? fetchRemoteImages;
  const now = options.now ?? (() => new Date());
  const getKey = lazyAesGcmKey(options.encryptionKey, messageContentUnavailable);

  // Expired rows wait for the hourly cleanup; they must already be invisible.
  function visibleTo(caller: Caller) {
    const conditions = [
      eq(message.userId, normalizeRequiredId(caller.userId, "userId")),
      gt(message.expiresAt, now()),
    ];
    if (caller.ownIdentitiesOnly) {
      conditions.push(
        inArray(
          message.identityId,
          db
            .select({ id: identity.id })
            .from(identity)
            .where(and(...identitiesVisibleTo(caller))),
        ),
      );
    }
    return conditions;
  }

  function matchesSearch(caller: Caller, input: string) {
    const search = parseMessageSearch(input);
    const text = sql`${message.fromAddress} || ' ' || coalesce(${message.subject}, '') || ' ' || coalesce(${message.preview}, '')`;

    return [
      ...search.words.map((word) => contains(text, word)),
      ...search.from.map((value) => contains(message.fromAddress, value)),
      ...search.subject.map((value) => contains(sql`coalesce(${message.subject}, '')`, value)),
      // The identity that received the mail: the `To` header is whatever the sender wrote.
      search.to.length > 0
        ? inArray(
            message.identityId,
            db
              .select({ id: identity.id })
              .from(identity)
              .where(
                and(
                  ...identitiesVisibleTo(caller),
                  ...search.to.map((value) => contains(identity.address, value)),
                ),
              ),
          )
        : undefined,
      search.unread === null
        ? undefined
        : search.unread
          ? isNull(message.readAt)
          : isNotNull(message.readAt),
      search.hasAttachment ? gt(message.attachmentCount, 0) : undefined,
      search.after ? gte(message.createdAt, search.after) : undefined,
      search.before ? lt(message.createdAt, search.before) : undefined,
    ];
  }

  async function getOwned(caller: Caller, messageId: string): Promise<MessageRecord> {
    const [row] = await db
      .select()
      .from(message)
      .where(and(...visibleTo(caller), eq(message.id, normalizeRequiredId(messageId, "messageId"))))
      .limit(1);

    if (!row) throw messageNotFound();
    return row;
  }

  async function readRaw(record: MessageRecord): Promise<Uint8Array<ArrayBuffer>> {
    const object = await options.bucket.get(record.storageKey);
    if (!object) throw messageContentUnavailable();

    try {
      const sealed = unpackSealedBox(new Uint8Array(await object.arrayBuffer()));
      return await open(await getKey(), sealed);
    } catch {
      throw messageContentUnavailable();
    }
  }

  async function readEmail(record: MessageRecord): Promise<Email> {
    // Stored mail already passed the inbound parser's size and nesting limits.
    return PostalMime.parse(await readRaw(record));
  }

  async function toContent(email: Email): Promise<MessageContent> {
    const sanitized = email.html ? await sanitizeHtml(email, email.html) : null;

    return {
      text: email.text ?? null,
      html: sanitized?.html ?? null,
      blockedRemoteContent: sanitized?.blockedRemoteContent ?? 0,
      // Worked out on every read, never stored: codes are secrets.
      verification: extractVerificationDetails({
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      attachments: email.attachments.map((attachment, index) => ({
        index,
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        sizeBytes: attachmentBytes(attachment).byteLength,
        inline: attachment.disposition === "inline" || attachment.related === true,
      })),
    };
  }

  return {
    async list(
      caller: Caller,
      query: Pick<MessageModel["listQuery"], "identityId" | "q" | "cursor" | "limit"> & {
        unread?: boolean;
        direction?: MessageDirection;
      },
    ): Promise<{ messages: MessageRecord[]; nextCursor: string | null }> {
      const after = query.cursor ? decodeCursor(query.cursor) : null;

      const rows = await db
        .select()
        .from(message)
        .where(
          and(
            ...visibleTo(caller),
            eq(message.direction, query.direction ?? "inbound"),
            query.identityId ? eq(message.identityId, query.identityId) : undefined,
            query.unread ? isNull(message.readAt) : undefined,
            ...matchesSearch(caller, query.q ?? ""),
            after
              ? or(
                  lt(message.createdAt, after.createdAt),
                  and(eq(message.createdAt, after.createdAt), lt(message.id, after.id)),
                )
              : undefined,
          ),
        )
        .orderBy(desc(message.createdAt), desc(message.id))
        .limit(query.limit + 1);

      const messages = rows.slice(0, query.limit);
      const last = messages.at(-1);
      return {
        messages,
        nextCursor: rows.length > query.limit && last ? encodeCursor(last) : null,
      };
    },

    async countUnread(caller: Caller, identityId?: string): Promise<number> {
      const [row] = await db
        .select({ unread: count() })
        .from(message)
        .where(
          and(
            ...visibleTo(caller),
            eq(message.direction, "inbound"),
            isNull(message.readAt),
            identityId ? eq(message.identityId, identityId) : undefined,
          ),
        );
      return row?.unread ?? 0;
    },

    async getWithContent(
      caller: Caller,
      messageId: string,
    ): Promise<{ message: MessageRecord; content: MessageContent; email: Email }> {
      const record = await getOwned(caller, messageId);
      const email = await readEmail(record);
      return { message: record, content: await toContent(email), email };
    },

    async getWithEmail(
      caller: Caller,
      messageId: string,
    ): Promise<{ message: MessageRecord; email: Email }> {
      const record = await getOwned(caller, messageId);
      return { message: record, email: await readEmail(record) };
    },

    /** The message's HTML with its remote images embedded. Tells the sender it was opened. */
    async getHtmlWithImages(
      caller: Caller,
      messageId: string,
    ): Promise<Pick<MessageContent, "html" | "blockedRemoteContent">> {
      const record = await getOwned(caller, messageId);
      const email = await readEmail(record);
      if (!email.html) return { html: null, blockedRemoteContent: 0 };

      const urls: string[] = [];
      await sanitizeHtml(email, email.html, (url) => {
        urls.push(url);
        return null;
      });
      const images = await fetchImages(urls);
      return sanitizeHtml(email, email.html, (url) => images.get(url) ?? null);
    },

    /** The attachment's decoded bytes. Its name and type are sender-controlled. */
    async getAttachment(
      caller: Caller,
      messageId: string,
      index: number,
    ): Promise<{ filename: string | null; mimeType: string; bytes: Uint8Array }> {
      const record = await getOwned(caller, messageId);
      const email = await readEmail(record);
      const attachment = email.attachments[index];
      if (!attachment) {
        throw new NymveilError("not_found", "The requested attachment was not found.");
      }
      return {
        filename: attachment.filename,
        mimeType: attachment.mimeType,
        bytes: attachmentBytes(attachment),
      };
    },

    async update(
      caller: Caller,
      messageId: string,
      input: MessageModel["updateBody"],
    ): Promise<MessageRecord> {
      const record = await getOwned(caller, messageId);
      const current = now();

      const [updated] = await db
        .update(message)
        .set({
          readAt: input.read ? (record.readAt ?? current) : null,
          updatedAt: current,
        })
        .where(and(eq(message.id, record.id), eq(message.userId, record.userId)))
        .returning();

      if (!updated) throw messageNotFound();
      return updated;
    },

    async delete(caller: Caller, messageId: string): Promise<void> {
      const record = await getOwned(caller, messageId);

      // Object first: a failed row delete leaves a row the user can delete again, never
      // an unreachable object.
      await options.bucket.delete(record.storageKey);
      await db
        .delete(message)
        .where(and(eq(message.id, record.id), eq(message.userId, record.userId)));
    },
  };
}

export type MessageService = ReturnType<typeof createMessageService>;
