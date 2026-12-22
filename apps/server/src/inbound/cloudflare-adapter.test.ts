import { describe, expect, test } from "bun:test";

import type { ForwardableEmailMessage } from "@cloudflare/workers-types";

import {
  CloudflareEmailAdapterError,
  createCloudflareEmailHandler,
  normalizeCloudflareEmailMessage,
} from "./cloudflare-adapter";

function createEmailMessage(
  overrides: Partial<
    Pick<ForwardableEmailMessage, "from" | "to" | "headers" | "raw" | "rawSize">
  > = {},
): ForwardableEmailMessage {
  return {
    from: " Sender@Example.TEST ",
    to: " GitHub-K7X2@Example.TEST ",
    headers: new Headers({
      "Message-ID": " <message-1@example.test> ",
      Subject: "Welcome",
    }),
    raw: new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("raw message"));
        controller.close();
      },
    }),
    rawSize: 12,
    ...overrides,
  } as ForwardableEmailMessage;
}

describe("Cloudflare email adapter", () => {
  test("normalizes the Cloudflare event and passes it to the processor", async () => {
    let received: Awaited<ReturnType<typeof normalizeCloudflareEmailMessage>> | undefined;
    let rawText = "";

    const handler = createCloudflareEmailHandler({
      async process(message) {
        received = message;

        for await (const chunk of message.raw) {
          rawText += new TextDecoder().decode(chunk);
        }
        return {
          status: "accepted",
          message: null,
          notifications: "succeeded",
          destinationCount: 1,
        };
      },
    });

    await handler(createEmailMessage());

    expect(received).toMatchObject({
      from: "sender@example.test",
      to: "github-k7x2@example.test",
      messageId: "<message-1@example.test>",
      rawSize: 12,
    });
    expect(rawText).toBe("raw message");
  });

  test("bounces only mail over a quota, never unknown recipients", async () => {
    const rejections: string[] = [];
    const message = (reason: "quota_exceeded" | "identity_not_found") => {
      const email = createEmailMessage();
      Object.assign(email, { setReject: (text: string) => rejections.push(`${reason}: ${text}`) });
      return email;
    };
    const handlerFor = (reason: "quota_exceeded" | "identity_not_found") =>
      createCloudflareEmailHandler({ process: async () => ({ status: "rejected", reason }) });

    await handlerFor("identity_not_found")(message("identity_not_found"));
    await handlerFor("quota_exceeded")(message("quota_exceeded"));

    expect(rejections).toHaveLength(1);
    expect(rejections[0]).toStartWith(
      "quota_exceeded: This address has reached its daily mail limit",
    );
  });

  test("allows an empty envelope sender for bounce messages", () => {
    expect(normalizeCloudflareEmailMessage(createEmailMessage({ from: "" })).from).toBe("");
  });

  test("rejects an empty recipient before processing", async () => {
    const process = async () =>
      ({
        status: "accepted",
        message: null,
        notifications: "succeeded",
        destinationCount: 1,
      }) as const;
    const handler = createCloudflareEmailHandler({ process });

    await expect(handler(createEmailMessage({ to: "  " }))).rejects.toEqual(
      new CloudflareEmailAdapterError(
        "invalid_recipient",
        "The inbound email recipient is required.",
      ),
    );
  });

  test("rejects invalid raw sizes before processing", () => {
    expect(() => normalizeCloudflareEmailMessage(createEmailMessage({ rawSize: -1 }))).toThrow(
      new CloudflareEmailAdapterError(
        "invalid_raw_size",
        "The inbound email raw size must be a non-negative safe integer.",
      ),
    );
  });
});
