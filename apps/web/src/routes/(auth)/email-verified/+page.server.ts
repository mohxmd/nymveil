import type { PageServerLoad } from "./$types";

// The API sends people here from the link in the email, with `?error=` when it fails.
export const load: PageServerLoad = ({ url, locals }) => ({
  error: url.searchParams.get("error"),
  signedIn: Boolean(locals.user),
});
