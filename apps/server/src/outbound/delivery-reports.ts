import { and, count, desc, eq, gte, isNull, ne, or, sql } from "drizzle-orm";

import { OUTBOUND_METRIC, sumUsage } from "#modules/usage/counter";
import {
  SENDING_HISTORY_DAYS,
  sendingPauseReason,
  usageDay,
  type DeliveryProblem,
  type SendingPauseReason,
} from "@nymveil/core";
import { deliveryEvent, identity, message, user, type Database } from "@nymveil/db";

export interface DeliveryReport {
  eventId: string;
  messageId: string;
  sender: string;
  recipient: string;
  problem: DeliveryProblem;
}

export interface DeliveryReportResult {
  /** False for mail that no identity sent, such as password resets. */
  known: boolean;
  paused: SendingPauseReason | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Providers retry for days before they give up. */
const MATCH_WINDOW_MS = 7 * DAY_MS;

export function createDeliveryReports(
  db: Database,
  { now = () => new Date() }: { now?: () => Date } = {},
) {
  async function findMessage(
    report: DeliveryReport,
    identityId: string,
    { guess }: { guess: boolean },
  ) {
    const sentByIdentity = and(
      eq(message.identityId, identityId),
      eq(message.direction, "outbound"),
    );
    const [exact] = await db
      .select({ id: message.id })
      .from(message)
      .where(and(sentByIdentity, eq(message.providerMessageId, report.messageId)))
      .limit(1);
    if (exact || !guess) return exact;

    // Cloudflare doesn't promise that the id it reports is the one it returned when sending.
    const [latest] = await db
      .select({ id: message.id })
      .from(message)
      .where(
        and(
          sentByIdentity,
          sql`lower(${message.toAddresses}) = ${JSON.stringify([report.recipient.toLowerCase()])}`,
          gte(message.createdAt, new Date(now().getTime() - MATCH_WINDOW_MS)),
          isNull(message.deliveryProblem),
        ),
      )
      .orderBy(desc(message.createdAt))
      .limit(1);
    return latest;
  }

  async function pauseIfNeeded(userId: string): Promise<SendingPauseReason | null> {
    const since = new Date(now().getTime() - SENDING_HISTORY_DAYS * DAY_MS);
    const [sent, problems] = await Promise.all([
      sumUsage(db, { userId, metric: OUTBOUND_METRIC, since: usageDay(since) }),
      db
        .select({ problem: deliveryEvent.problem, total: count() })
        .from(deliveryEvent)
        .where(and(eq(deliveryEvent.userId, userId), gte(deliveryEvent.createdAt, since)))
        .groupBy(deliveryEvent.problem),
    ]);
    const totals = new Map(problems.map(({ problem, total }) => [problem, total]));
    const reason = sendingPauseReason({
      sent,
      bounces: totals.get("bounced") ?? 0,
      complaints: totals.get("complained") ?? 0,
    });
    if (reason) {
      await db.update(user).set({ sendingPausedReason: reason }).where(eq(user.id, userId));
    }
    return reason;
  }

  return {
    /** Safe to repeat: the provider may report the same event more than once. */
    async record(report: DeliveryReport): Promise<DeliveryReportResult> {
      const [sender] = await db
        .select({ identityId: identity.id, userId: identity.userId })
        .from(identity)
        .where(eq(identity.address, report.sender.trim().toLowerCase()))
        .limit(1);
      if (!sender) return { known: false, paused: null };

      const [created] = await db
        .insert(deliveryEvent)
        .values({
          id: report.eventId,
          userId: sender.userId,
          problem: report.problem,
          createdAt: now(),
        })
        .onConflictDoNothing()
        .returning({ id: deliveryEvent.id });

      // Reported before: a guess would now pick another email to the same person.
      const target = await findMessage(report, sender.identityId, { guess: Boolean(created) });
      if (target) {
        await db
          .update(message)
          .set({ deliveryProblem: report.problem })
          .where(
            and(
              eq(message.id, target.id),
              // A complaint says more than a bounce, whichever comes first.
              or(isNull(message.deliveryProblem), ne(message.deliveryProblem, "complained")),
            ),
          );
      }

      return { known: true, paused: await pauseIfNeeded(sender.userId) };
    },
  };
}

export type DeliveryReports = ReturnType<typeof createDeliveryReports>;
