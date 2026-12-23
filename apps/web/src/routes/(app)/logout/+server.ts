import { error, redirect } from "@sveltejs/kit";

import type { RequestHandler } from "./$types";

export const POST: RequestHandler = async ({ fetch }) => {
  const response = await fetch("/api/auth/sign-out", { method: "POST" });
  if (!response.ok) error(503, "Could not sign you out. Please try again.");

  redirect(303, "/login");
};
