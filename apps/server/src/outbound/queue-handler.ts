import type { MessageBatch } from "@cloudflare/workers-types";
import { createLogger } from "evlog";
import { z } from "zod";

import type { DeliveryProblem } from "@nymveil/core";

import type { DeliveryReport, DeliveryReports } from "./delivery-reports";

const EVENT_PREFIX = "cf.email.sending.message.";

const problems: Record<string, DeliveryProblem> = {
  bounced: "bounced",
  failed: "failed",
  complained: "complained",
};

// https://developers.cloudflare.com/queues/event-subscriptions/events-schemas/
const eventSchema = z.object({
  type: z.string(),
  payload: z.object({
    eventId: z.string().min(1),
    messageId: z.string(),
    sender: z.string(),
    recipient: z.string(),
    bounce: z.object({ type: z.string() }).optional(),
  }),
});

/** Reads a Cloudflare Email Sending event, or `null` for one that needs no action. */
export function parseDeliveryEvent(body: unknown): DeliveryReport | null {
  const { type, payload } = eventSchema.parse(body);
  const problem = type.startsWith(EVENT_PREFIX) && problems[type.slice(EVENT_PREFIX.length)];
  if (!problem) return null;

  const { eventId, messageId, sender, recipient, bounce } = payload;
  // Also reported as a bounce when retries ran out, which is the receiving server's trouble.
  const gaveUp = problem === "bounced" && bounce?.type !== "hard";
  return { eventId, messageId, sender, recipient, problem: gaveUp ? "failed" : problem };
}

/** Handles the queue that Cloudflare Email Sending reports bounces and complaints to. */
export function createDeliveryQueueHandler(reports: Pick<DeliveryReports, "record">) {
  return async (batch: Pick<MessageBatch, "messages">): Promise<void> => {
    for (const item of batch.messages) {
      // Only the outcome is logged, never addresses.
      const log = createLogger({ handler: "delivery-report" });
      try {
        const report = parseDeliveryEvent(item.body);
        if (report) {
          log.set({ delivery: { problem: report.problem, ...(await reports.record(report)) } });
        }
        item.ack();
      } catch (error) {
        const malformed = error instanceof z.ZodError;
        log.error(malformed ? "Unknown event format" : String(error));
        if (malformed) item.ack();
        else item.retry();
      } finally {
        log.emit();
      }
    }
  };
}
