/**
 * OAuth scopes a connected app can hold. `mail:own` covers only the addresses the app creates,
 * `mail:all` everything the user has.
 */
export const mailScopes = ["mail:own", "mail:all"] as const;

/** `all` needs both the token and the user's current choice to allow it. */
export function hasFullMailAccess(...scopeLists: readonly (readonly string[])[]): boolean {
  return scopeLists.every((scopes) => scopes.includes("mail:all"));
}
