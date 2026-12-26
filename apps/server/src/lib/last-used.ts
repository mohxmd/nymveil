// Writing on every request would cost a D1 write each time; minutes are precise enough.
export const LAST_USED_RESOLUTION_MS = 5 * 60 * 1000;

export function shouldUpdateLastUsed(lastUsedAt: Date | null, now: Date): boolean {
  return !lastUsedAt || now.getTime() - lastUsedAt.getTime() >= LAST_USED_RESOLUTION_MS;
}
