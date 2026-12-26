/** Reads a limit from the environment. Empty means unlimited, returned as `null`. */
export function parseLimit(name: string, value: string | undefined): number | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    // Fail at startup: a typo must not silently make a limit unlimited.
    throw new TypeError(`${name} must be a positive whole number or empty for unlimited.`);
  }
  return parsed;
}
