import { eq } from "drizzle-orm";
import type { Email } from "postal-mime";

import { messageStorageKey, putSealedMessage, type MessageBucket } from "#inbound/messages";
import {
  encodeBase64,
  encodeHex,
  encodeUtf8,
  lazyAesGcmKey,
  sha256,
  type Bytes,
} from "#lib/crypto";
import type { AuthUser } from "#lib/router";
import { reserveSending, type SendingLimits } from "#outbound/sending-quota";
import {
  canReply,
  isLimitedSharedUse,
  messageExpiresAt,
  messageRetentionMs,
  NymveilError,
  replyHeaders,
  replySubject,
  toMessagePreview,
  type Caller,
  type MessageRecord,
  type SendingPauseReason,
  type SharedDomainPolicy,
} from "@nymveil/core";
import { domain, identity, message, user as userTable, type Database } from "@nymveil/db";
import {
  EmailRefusedError,
  type PersonalEmail,
  type SendPersonalEmail,
} from "@nymveil/email/personal";

import type { MessageModel } from "./model";
import type { MessageService } from "./service";

export interface ReplyServiceOptions {
  messages: Pick<MessageService, "getWithEmail">;
  bucket: MessageBucket & { delete(key: string): Promise<void> };
  encryptionKey: string | undefined;
  sendEmail: SendPersonalEmail;
  /** Hostnames set up in Cloudflare Email Sending. Empty turns sending off. */
  sendingDomains: ReadonlySet<string>;
  accountCanSend: (user: AuthUser) => boolean;
  limits: SendingLimits;
  sharedDomains: SharedDomainPolicy;
  now?: () => Date;
}

const EMAIL_ADDRESS = /^[^\s@<>,;:"()[\]\\]+@[^\s@<>,;:"()[\]\\]+\.[^\s@<>,;:"()[\]\\]+$/;

const refusals: Record<string, string> = {
  E_RECIPIENT_SUPPRESSED:
    "This recipient can't be reached: earlier mail to them bounced or was marked as spam.",
  E_RATE_LIMIT_EXCEEDED: "Too many emails were sent just now. Try again in a minute.",
  E_DAILY_LIMIT_EXCEEDED: "Today's sending limit is used up. Try again tomorrow.",
  E_SENDER_NOT_VERIFIED: "This domain isn't set up for sending in Cloudflare.",
  E_SENDER_DOMAIN_NOT_AVAILABLE: "This domain isn't set up for sending in Cloudflare.",
  E_SENDER_DOMAIN_NOT_CONFIGURED: "This domain isn't set up for sending in Cloudflare.",
  E_EMAIL_SENDING_NOT_READY: "Cloudflare is still setting up sending. Try again later.",
};

const pauses: Record<SendingPauseReason, string> = {
  complaints: "Sending is paused because people marked your mail as spam.",
  bounces: "Sending is paused because too many of your emails couldn't be delivered.",
};

const messageStorageUnavailable = () =>
  new NymveilError("unavailable", "Message storage is temporarily unavailable.");

/** Where the sender wants answers. Both headers are whatever they wrote. */
function replyAddress(email: Email): string | null {
  const address = email.replyTo?.[0]?.address ?? email.from?.address;
  return address && EMAIL_ADDRESS.test(address) ? address : null;
}

/** The copy kept for Sent, in the same format as received mail. */
function toRawEmail({ from, to, subject, text, headers }: PersonalEmail, date: Date): Bytes {
  const body = encodeBase64(encodeUtf8(text)).replace(/.{76}/g, "$&\r\n");
  return encodeUtf8(
    [
      `From: ${from}`,
      `To: ${to}`,
      `Subject: =?utf-8?B?${encodeBase64(encodeUtf8(subject))}?=`,
      `Date: ${date.toUTCString()}`,
      ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`),
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      body,
    ].join("\r\n"),
  );
}

export function createReplyService(
  db: Database,
  {
    messages,
    bucket,
    encryptionKey,
    sendEmail,
    sendingDomains,
    accountCanSend,
    limits,
    sharedDomains,
    now = () => new Date(),
  }: ReplyServiceOptions,
) {
  const getKey = lazyAesGcmKey(encryptionKey, messageStorageUnavailable);

  /** The identity that may answer the message, and to whom, or `null`. */
  async function findRoute(user: AuthUser, caller: Caller, original: MessageRecord, email: Email) {
    const to = replyAddress(email);
    if (!to || original.direction !== "inbound") return null;

    const [row] = await db
      .select({ identity, domain })
      .from(identity)
      .innerJoin(domain, eq(domain.id, identity.domainId))
      .where(eq(identity.id, original.identityId));
    const allowed =
      row &&
      canReply({
        caller,
        accountCanSend: accountCanSend(user),
        sendingDomains,
        identity: row.identity,
        domain: row.domain,
        now: now(),
      });
    return allowed ? { to, ...row } : null;
  }

  async function findByDedupeKey(dedupeKey: string): Promise<MessageRecord> {
    const [row] = await db.select().from(message).where(eq(message.dedupeKey, dedupeKey));
    if (!row) throw new NymveilError("conflict", "This reply is already being sent.");
    return row;
  }

  return {
    /** Who a reply would go to, or `null` when this caller can't send one. */
    async recipientFor(
      user: AuthUser,
      caller: Caller,
      original: MessageRecord,
      email: Email,
    ): Promise<string | null> {
      return (await findRoute(user, caller, original, email))?.to ?? null;
    },

    /**
     * Sends a reply once per `input.id`. The result has no `sentAt` when nobody can tell whether
     * it left. It is never sent again on its own.
     */
    async send(
      user: AuthUser,
      caller: Caller,
      messageId: string,
      input: MessageModel["replyBody"],
    ): Promise<MessageRecord> {
      const { message: original, email } = await messages.getWithEmail(caller, messageId);
      const route = await findRoute(user, caller, original, email);
      if (!route) throw new NymveilError("invalid_state", "This message can't be replied to.");

      const [sender] = await db
        .select({ pausedReason: userTable.sendingPausedReason })
        .from(userTable)
        .where(eq(userTable.id, caller.userId));
      if (sender?.pausedReason) {
        throw new NymveilError(
          "invalid_state",
          `${pauses[sender.pausedReason]} Contact whoever runs this site.`,
        );
      }

      const current = now();
      const reply: PersonalEmail = {
        from: route.identity.address,
        to: route.to,
        subject: replySubject(email.subject),
        text: input.text,
        headers: replyHeaders(email.messageId, email.references),
      };
      const raw = toRawEmail(reply, current);
      const dedupeKey = encodeHex(await sha256(`reply\n${caller.userId}\n${input.id}`));
      const storageKey = messageStorageKey(caller.userId, dedupeKey);
      const key = await getKey();

      const [created] = await db
        .insert(message)
        .values({
          id: crypto.randomUUID(),
          userId: caller.userId,
          identityId: route.identity.id,
          direction: "outbound",
          dedupeKey,
          inReplyTo: reply.headers["In-Reply-To"] ?? null,
          fromAddress: reply.from,
          toAddresses: [reply.to],
          subject: reply.subject,
          preview: toMessagePreview(reply.text),
          sizeBytes: raw.byteLength,
          storageKey,
          readAt: current,
          expiresAt: messageExpiresAt(
            current,
            messageRetentionMs(route.identity.messageRetentionHours),
          ),
          createdAt: current,
          updatedAt: current,
        })
        .onConflictDoNothing()
        .returning();
      if (!created) return findByDedupeKey(dedupeKey);

      // Removing the row lets the same reply be tried again.
      const discard = async () => {
        await bucket.delete(storageKey);
        await db.delete(message).where(eq(message.id, created.id));
      };

      let release: () => Promise<void>;
      try {
        release = await reserveSending(db, limits, {
          userId: caller.userId,
          shared: isLimitedSharedUse(route.domain, caller.userId, sharedDomains),
          now: current,
        });
      } catch (error) {
        await discard();
        throw error;
      }

      try {
        await putSealedMessage(bucket, key, storageKey, raw);
      } catch {
        await release();
        await discard();
        throw messageStorageUnavailable();
      }

      let providerMessageId: string | null;
      try {
        providerMessageId = await sendEmail(reply);
      } catch (error) {
        if (!(error instanceof EmailRefusedError)) return created;
        await release();
        await discard();
        throw new NymveilError(
          "unavailable",
          refusals[error.code] ?? `The reply was refused and not sent (${error.code}).`,
        );
      }

      try {
        const sentAt = now();
        await db
          .update(message)
          .set({ sentAt, providerMessageId })
          .where(eq(message.id, created.id));
        return { ...created, sentAt, providerMessageId };
      } catch {
        // It left. An error here would invite the user to send it again.
        return created;
      }
    },
  };
}

export type ReplyService = ReturnType<typeof createReplyService>;
