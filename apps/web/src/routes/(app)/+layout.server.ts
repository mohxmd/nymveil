import { redirect } from "@sveltejs/kit";

import { SIDEBAR_COOKIE_NAME } from "@nymveil/ui/sidebar/constants";

import type { LayoutServerLoad } from "./$types";
import { CLOSED_GROUPS_COOKIE } from "./navigation";

export const load: LayoutServerLoad = ({ cookies, locals }) => {
  // hooks.server.ts already guards this group; this narrows the type.
  if (!locals.user) redirect(303, "/login");

  return {
    user: { name: locals.user.name, email: locals.user.email, isOperator: locals.user.isOperator },
    sidebarOpen: cookies.get(SIDEBAR_COOKIE_NAME) !== "false",
    closedGroups: cookies.get(CLOSED_GROUPS_COOKIE)?.split(".") ?? [],
  };
};
