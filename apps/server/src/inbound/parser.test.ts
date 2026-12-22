import { describe, expect, test } from "bun:test";

import { InboundEmailParseError, parseInboundEmail } from "./parser";
import type { InboundEmail } from "./types";

function createInboundEmail(rawMessage: string, rawSize = rawMessage.length): InboundEmail {
  return {
    from: "sender@example.test",
    to: "identity@example.test",
    messageId: "<envelope-1@example.test>",
    rawSize,
    raw: (async function* () {
      yield new TextEncoder().encode(rawMessage);
    })(),
  };
}

function createFailingRaw(): AsyncIterable<Uint8Array> {
  return {
    [Symbol.asyncIterator]() {
      return {
        async next(): Promise<IteratorResult<Uint8Array>> {
          throw new Error("private parser failure details");
        },
      };
    },
  };
}

describe("inbound email parser", () => {
  test("keeps normalized headers, a text preview and the exact raw bytes", async () => {
    const rawMessage = [
      "From: Header Sender <header@example.test>",
      "To: Identity@Example.test, Team: one@example.test, identity@example.test;",
      "Message-ID: <parsed-1@example.test>",
      "In-Reply-To: <earlier@example.test>",
      "Subject:   Welcome   to Nymveil ",
      "Content-Type: multipart/alternative; boundary=boundary-1",
      "",
      "--boundary-1",
      "Content-Type: text/plain; charset=utf-8",
      "",
      "Hello\r\n\r\nWorld",
      "--boundary-1",
      "Content-Type: text/html; charset=utf-8",
      "",
      "<p>Hello</p><script>alert('unsafe')</script><p>World</p>",
      "--boundary-1--",
      "",
    ].join("\r\n");

    const parsed = await parseInboundEmail(createInboundEmail(rawMessage));

    expect(parsed).toEqual({
      raw: new Uint8Array(new TextEncoder().encode(rawMessage)),
      from: "header@example.test",
      to: ["identity@example.test", "one@example.test"],
      subject: "Welcome to Nymveil",
      messageId: "<parsed-1@example.test>",
      inReplyTo: "<earlier@example.test>",
      preview: "Hello World",
      verificationCode: null,
      attachmentCount: 0,
    });
  });

  test("finds the verification code", async () => {
    const parsed = await parseInboundEmail(
      createInboundEmail("Subject: Sign in\r\n\r\nYour login code is 482913."),
    );
    expect(parsed.verificationCode).toBe("482913");
  });

  test("builds the preview from HTML when there is no text part", async () => {
    const parsed = await parseInboundEmail(
      createInboundEmail(
        [
          "Content-Type: text/html; charset=utf-8",
          "",
          "<html><head><style>p{}</style></head><body><p>Tom &amp; Jerry</p><script>x()</script></body></html>",
        ].join("\r\n"),
      ),
    );

    expect(parsed.preview).toBe("Tom & Jerry");
  });

  test("rejects a message before consuming the raw stream when its declared size is too large", async () => {
    let consumed = false;
    const message = {
      ...createInboundEmail("Subject: ignored\r\n\r\nignored", 101),
      raw: (async function* () {
        consumed = true;
        yield new Uint8Array();
      })(),
    } satisfies InboundEmail;

    await expect(parseInboundEmail(message, { maxMessageSize: 100 })).rejects.toEqual(
      new InboundEmailParseError(
        "message_too_large",
        "The inbound email exceeds the configured message size limit.",
      ),
    );
    expect(consumed).toBe(false);
  });

  test("falls back to envelope values for malformed MIME", async () => {
    const parsed = await parseInboundEmail(
      createInboundEmail("Content-Type: multipart/mixed; boundary=missing\r\n\r\n"),
    );

    expect(parsed).toMatchObject({
      from: "sender@example.test",
      to: [],
      subject: null,
      messageId: "<envelope-1@example.test>",
      inReplyTo: null,
      attachmentCount: 0,
    });
  });

  test("maps raw stream failures to a safe parse error", async () => {
    const message = {
      ...createInboundEmail("Subject: ignored\r\n\r\nignored"),
      raw: createFailingRaw(),
    } satisfies InboundEmail;

    await expect(parseInboundEmail(message)).rejects.toEqual(
      new InboundEmailParseError("malformed_message", "The inbound email could not be parsed."),
    );
  });
});
