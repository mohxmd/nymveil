/**
 * What went wrong with an email after the provider took it. `failed` is nobody's fault, such as
 * an outage, so it never counts against the sender.
 */
export const deliveryProblems = ["bounced", "failed", "complained"] as const;
export type DeliveryProblem = (typeof deliveryProblems)[number];

export const sendingPauseReasons = ["complaints", "bounces"] as const;
export type SendingPauseReason = (typeof sendingPauseReasons)[number];

/** How far back bounces and complaints count. */
export const SENDING_HISTORY_DAYS = 30;

const MAX_COMPLAINTS = 2;
const MIN_SENT_FOR_BOUNCE_RATE = 50;
const MAX_BOUNCE_RATE = 0.02;

/**
 * Whether an account must stop sending. Mail providers judge the whole service by its worst
 * sender, so this is stricter than what they allow the service.
 */
export function sendingPauseReason(history: {
  sent: number;
  bounces: number;
  complaints: number;
}): SendingPauseReason | null {
  if (history.complaints >= MAX_COMPLAINTS) return "complaints";
  if (
    history.sent >= MIN_SENT_FOR_BOUNCE_RATE &&
    history.bounces / history.sent > MAX_BOUNCE_RATE
  ) {
    return "bounces";
  }
  return null;
}
