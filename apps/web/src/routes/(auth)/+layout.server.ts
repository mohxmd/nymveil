import { createApiClient, unwrap } from "#lib/server/api/client.ts";

import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = (event) =>
  unwrap(createApiClient(event)["sign-in-providers"].$get());
