// Added to the address by our own forms and by failed sign-ins. The signature covers the rest.
const isOurs = (name: string) =>
  name.startsWith("/") || name === "error" || name === "error_description";

/**
 * The request of an app that wants to connect, or "" without one. Better Auth signs it and puts
 * it in the address, where it stays until the user has signed in and answered.
 */
export function connectQuery(url: URL): string {
  if (!url.searchParams.has("client_id") || !url.searchParams.has("sig")) return "";
  return new URLSearchParams([...url.searchParams].filter(([name]) => !isOurs(name))).toString();
}

export function afterSignIn(url: URL): string {
  const query = connectQuery(url);
  return query ? `/connect?${query}` : "/inbox";
}
