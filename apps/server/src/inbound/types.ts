export interface InboundEmail {
  readonly from: string;
  readonly to: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly messageId: string | null;
  readonly raw: AsyncIterable<Uint8Array>;
  readonly rawSize: number;
}

export interface InboundEmailAttachment {
  readonly filename: string | null;
  readonly mimeType: string;
  readonly disposition: "attachment" | "inline" | null;
  readonly contentId: string | null;
  readonly size: number;
}

export interface ParsedInboundEmail {
  readonly from: string;
  readonly to: string;
  readonly subject: string | null;
  readonly text: string | null;
  readonly html: string | null;
  readonly messageId: string | null;
  readonly date: string | null;
  readonly attachments: readonly InboundEmailAttachment[];
}

export interface InboundEmailProcessor {
  process(message: InboundEmail): void | Promise<void>;
}
