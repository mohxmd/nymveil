/**
 * Messages API module (`/api/messages`).
 *
 * Lists, reads, marks, and deletes inbox messages. Content is decrypted from R2 on
 * read and HTML is sanitized before it leaves the server. All routes require an
 * authenticated session and only ever see the caller's own messages.
 */
import { attachmentDisposition } from "#lib/content-disposition";
import { createRouter } from "#lib/router";
import { createUserRateLimitMiddleware, type RateLimiter } from "#middleware";

import { serializeMessage, serializeMessageSummary } from "./model";
import * as routes from "./routes";
import type { MessageService } from "./service";

export interface MessageRouterDependencies {
  service: MessageService;
  remoteImagesRateLimiter?: RateLimiter;
}

export function createMessageRouter({
  service,
  remoteImagesRateLimiter,
}: MessageRouterDependencies) {
  // One request can reach 40 addresses a sender chose; without a limit it could be aimed at someone.
  const remoteImagesRateLimit = remoteImagesRateLimiter
    ? [createUserRateLimitMiddleware(remoteImagesRateLimiter, "message:remote-images")]
    : [];

  return createRouter()
    .openapi(routes.listMessagesRoute, async (c) => {
      const query = c.req.valid("query");
      const [page, unreadCount] = await Promise.all([
        service.list(c.var.caller, query),
        service.countUnread(c.var.caller, query.identityId),
      ]);
      return c.json(
        {
          messages: page.messages.map(serializeMessageSummary),
          nextCursor: page.nextCursor,
          unreadCount,
        },
        200,
      );
    })
    .openapi(routes.getMessageRoute, async (c) => {
      const { message, content } = await service.getWithContent(
        c.var.caller,
        c.req.valid("param").messageId,
      );
      // Decrypted mail must not sit in shared or browser caches.
      c.header("Cache-Control", "private, no-store");
      return c.json({ message: serializeMessage(message), content }, 200);
    })
    .openapi({ ...routes.loadRemoteImagesRoute, middleware: remoteImagesRateLimit }, async (c) => {
      const content = await service.getHtmlWithImages(c.var.caller, c.req.valid("param").messageId);
      c.header("Cache-Control", "private, no-store");
      return c.json(content, 200);
    })
    .openapi(routes.getAttachmentRoute, async (c) => {
      const { messageId, index } = c.req.valid("param");
      const attachment = await service.getAttachment(c.var.caller, messageId, index);
      // Sender-chosen types like text/html or image/svg+xml must never render on this
      // origin, so every attachment is an opaque download in a sandbox.
      return c.body(new Uint8Array(attachment.bytes), 200, {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": attachmentDisposition(attachment.filename),
        "Content-Security-Policy": "sandbox; default-src 'none'",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      });
    })
    .openapi(routes.updateMessageRoute, async (c) => {
      const updated = await service.update(
        c.var.caller,
        c.req.valid("param").messageId,
        c.req.valid("json"),
      );
      return c.json({ message: serializeMessage(updated) }, 200);
    })
    .openapi(routes.deleteMessageRoute, async (c) => {
      await service.delete(c.var.caller, c.req.valid("param").messageId);
      return c.json({ ok: true as const }, 200);
    });
}
