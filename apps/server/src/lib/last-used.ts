// Writing on every request would cost a D1 write per agent call; minutes are precise enough.
const RESOLUTION_MS = 5 * 60 * 1000;

export function shouldUpdateLastUsed(lastUsedAt: Date | null, now: Date): boolean {
  return !lastUsedAt || now.getTime() - lastUsedAt.getTime() >= RESOLUTION_MS;
}
