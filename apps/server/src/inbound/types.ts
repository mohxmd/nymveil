import type { InboundRoutingRejectionReason } from "@nymveil/core";

import type { DeliveryOverallStatus } from "./delivery";
import type { InboundEmailParseErrorCode } from "./parser";

export interface InboundEmail {
  readonly from: string;
  readonly to: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly messageId: string | null;
  readonly raw: AsyncIterable<Uint8Array>;
  readonly rawSize: number;
}

export interface ParsedInboundEmail {
  readonly from: string;
  readonly subject: string | null;
  readonly messageId: string | null;
}

/** What happened to a message. Safe to log: no addresses or content. */
export type InboundEmailOutcome =
  | { readonly status: "rejected"; readonly reason: InboundRoutingRejectionReason }
  | { readonly status: "unparseable"; readonly code: InboundEmailParseErrorCode }
  | {
      readonly status: "accepted";
      readonly delivery: DeliveryOverallStatus;
      readonly destinationCount: number;
    };

export interface InboundEmailProcessor {
  process(message: InboundEmail): Promise<InboundEmailOutcome>;
}
