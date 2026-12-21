/**
 * Messages API module (`/api/messages`).
 *
 * Lists, reads, marks, and deletes inbox messages. Content is decrypted from R2 on
 * read and HTML is sanitized before it leaves the server. All routes require an
 * authenticated session and only ever see the caller's own messages.
 */
import { createRouter } from "#lib/router";

import { serializeMessage, serializeMessageSummary } from "./model";
import * as routes from "./routes";
import type { MessageService } from "./service";

export function createMessageRouter(service: MessageService) {
  return createRouter()
    .openapi(routes.listMessagesRoute, async (c) => {
      const page = await service.list(c.var.user.id, c.req.valid("query"));
      return c.json(
        { messages: page.messages.map(serializeMessageSummary), nextCursor: page.nextCursor },
        200,
      );
    })
    .openapi(routes.getMessageRoute, async (c) => {
      const { message, content } = await service.getWithContent(
        c.var.user.id,
        c.req.valid("param").messageId,
      );
      // Decrypted mail must not sit in shared or browser caches.
      c.header("Cache-Control", "private, no-store");
      return c.json({ message: serializeMessage(message), content }, 200);
    })
    .openapi(routes.updateMessageRoute, async (c) => {
      const updated = await service.update(
        c.var.user.id,
        c.req.valid("param").messageId,
        c.req.valid("json"),
      );
      return c.json({ message: serializeMessage(updated) }, 200);
    })
    .openapi(routes.deleteMessageRoute, async (c) => {
      await service.delete(c.var.user.id, c.req.valid("param").messageId);
      return c.json({ ok: true as const }, 200);
    });
}
