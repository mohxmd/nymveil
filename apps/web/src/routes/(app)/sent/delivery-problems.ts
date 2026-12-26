import type { MessageSummary } from "#lib/api/types.ts";

type DeliveryProblem = NonNullable<MessageSummary["deliveryProblem"]>;

export const deliveryProblems: Record<DeliveryProblem, { label: string; explanation: string }> = {
  bounced: {
    label: "Not delivered",
    explanation:
      "The recipient's mail server refused this email. The address may not exist. Check it before you write again.",
  },
  failed: {
    label: "Not delivered",
    explanation: "This email couldn't be delivered. You can try again later.",
  },
  complained: {
    label: "Marked as spam",
    explanation:
      "The recipient marked this email as spam. Don't write to them again: two reports pause your sending.",
  },
};

export const unconfirmed = {
  label: "Not confirmed",
  explanation:
    "The connection broke while this was being sent, so we don't know if it arrived. It won't be sent again on its own. Ask the person before you write again.",
};
