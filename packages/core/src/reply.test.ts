import { describe, expect, test } from "bun:test";

import { canReply, replyHeaders, replySubject, type ReplyPolicyInput } from "./reply";
import { sessionCaller } from "./types";

const now = new Date("2026-12-26T12:00:00.000Z");
const allowed: ReplyPolicyInput = {
  caller: sessionCaller("user-1"),
  accountCanSend: true,
  sendingDomains: new Set(["example.com"]),
  identity: { status: "active", expiresAt: null },
  domain: { hostname: "example.com", status: "verified" },
  now,
};

test("only people with an active address on a sending domain can reply", () => {
  expect(canReply(allowed)).toBe(true);
  const refused: Partial<ReplyPolicyInput>[] = [
    { accountCanSend: false },
    { caller: { ...allowed.caller, apiKeyId: "key-1" } },
    { caller: { ...allowed.caller, clientId: "app-1" } },
    { sendingDomains: new Set() },
    { identity: { status: "torched", expiresAt: null } },
    { identity: { status: "active", expiresAt: now } },
    { domain: { hostname: "example.com", status: "pending" } },
    { domain: { hostname: "mail.example.com", status: "verified" } },
  ];
  for (const change of refused) expect(canReply({ ...allowed, ...change })).toBe(false);
});

test("adds Re: once", () => {
  expect(replySubject("Your order")).toBe("Re: Your order");
  expect(replySubject("RE: Your order")).toBe("RE: Your order");
  expect(replySubject("Hi\r\nBcc: a@b.test")).toBe("Re: Hi Bcc: a@b.test");
  expect(replySubject(null)).toBe("Re:");
});

describe("replyHeaders", () => {
  test("continues the conversation", () => {
    expect(replyHeaders("<3@a.test>", "<1@a.test>\r\n <2@a.test>")).toEqual({
      "In-Reply-To": "<3@a.test>",
      References: "<1@a.test> <2@a.test> <3@a.test>",
    });
    expect(replyHeaders("<1@a.test>", null)).toEqual({
      "In-Reply-To": "<1@a.test>",
      References: "<1@a.test>",
    });
  });

  test("ignores ids that are missing or malformed", () => {
    expect(replyHeaders(null, "<1@a.test>")).toEqual({});
    expect(replyHeaders("no brackets", null)).toEqual({});
    expect(replyHeaders("<a b@a.test>", null)).toEqual({});
  });

  test("keeps the first and latest messages of a long conversation", () => {
    const ids = Array.from({ length: 200 }, (_, index) => `<${index}@conversation.test>`);
    const { References = "" } = replyHeaders("<last@a.test>", ids.join(" "));
    expect(References.length).toBeLessThanOrEqual(2048);
    expect(References).toStartWith("<0@conversation.test> ");
    expect(References).toEndWith("<199@conversation.test> <last@a.test>");
  });
});
