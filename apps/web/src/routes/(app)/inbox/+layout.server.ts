import { createApiClient, unwrap } from "#lib/server/api/client.ts";

import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async (event) => {
  event.depends("inbox:messages");

  const { searchParams } = event.url;
  const api = createApiClient(event);
  const [{ messages, nextCursor, unreadCount }, { identities }, { inboundToday, storageBytes }] =
    await Promise.all([
      unwrap(
        api.messages.$get({
          query: {
            identityId: searchParams.get("identity") ?? undefined,
            unread: searchParams.get("unread") === "true" ? "true" : undefined,
            q: searchParams.get("q") ?? undefined,
            cursor: searchParams.get("cursor") ?? undefined,
          },
        }),
      ),
      unwrap(api.identities.$get()),
      unwrap(api.me.usage.$get()),
    ]);

  const { used, limit } = inboundToday;
  const reachedLimit = limit !== null && used >= limit ? limit : null;

  const almostFull =
    storageBytes.limit !== null && storageBytes.used >= storageBytes.limit * 0.9
      ? { used: storageBytes.used, limit: storageBytes.limit }
      : null;

  return { messages, nextCursor, unreadCount, identities, reachedLimit, almostFull };
};
