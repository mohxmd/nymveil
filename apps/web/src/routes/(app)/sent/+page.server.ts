import { createApiClient, unwrap } from "#lib/server/api/client.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const cursor = event.url.searchParams.get("cursor") ?? undefined;
  const { messages, nextCursor } = await unwrap(
    createApiClient(event).messages.$get({ query: { direction: "outbound", cursor } }),
  );
  return { messages, nextCursor, isFirstPage: !cursor };
};
