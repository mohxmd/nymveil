import {
  decrementUsage,
  incrementUsage,
  OUTBOUND_METRIC,
  OUTBOUND_SHARED_METRIC,
} from "#modules/usage/counter";
import { isOverDailyLimit, NymveilError, usageDay } from "@nymveil/core";
import type { Database } from "@nymveil/db";

export interface SendingLimits {
  maxPerDay: number | null;
  /** From shared domains the sender doesn't own. Counts towards `maxPerDay` too. */
  maxSharedPerDay: number | null;
}

/**
 * Counts one email against today's limits, or throws when there is no room. Returns a function
 * that takes it back, for an email that was not sent.
 */
export async function reserveSending(
  db: Database,
  limits: SendingLimits,
  { userId, shared, now }: { userId: string; shared: boolean; now: Date },
): Promise<() => Promise<void>> {
  const period = usageDay(now);
  const counted: string[] = [];
  const release = async () => {
    for (const metric of counted) await decrementUsage(db, { userId, metric, period });
  };

  const counters = [
    { metric: OUTBOUND_METRIC, limit: limits.maxPerDay },
    ...(shared ? [{ metric: OUTBOUND_SHARED_METRIC, limit: limits.maxSharedPerDay }] : []),
  ];
  for (const { metric, limit } of counters) {
    const count = await incrementUsage(db, { userId, metric, period, now });
    counted.push(metric);
    if (isOverDailyLimit(count, limit)) {
      await release();
      throw new NymveilError(
        "quota_exceeded",
        metric === OUTBOUND_SHARED_METRIC
          ? `You can send ${limit} emails a day from shared domains. Try again after midnight UTC.`
          : `You can send ${limit} emails a day. Try again after midnight UTC.`,
      );
    }
  }
  return release;
}
