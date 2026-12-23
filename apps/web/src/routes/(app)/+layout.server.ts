import { redirect } from "@sveltejs/kit";

import { SIDEBAR_COOKIE_NAME } from "#lib/components/ui/sidebar/constants.ts";

import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = ({ cookies, locals }) => {
  // hooks.server.ts already guards this group; this narrows the type.
  if (!locals.user) redirect(303, "/login");

  return {
    user: { name: locals.user.name, email: locals.user.email },
    sidebarOpen: cookies.get(SIDEBAR_COOKIE_NAME) !== "false",
  };
};
