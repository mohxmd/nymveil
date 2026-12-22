import { describe, expect, test } from "bun:test";

import { extractVerificationDetails } from "./verification";

function codeOf(input: { subject?: string; text?: string; html?: string }) {
  return extractVerificationDetails(input).code;
}

describe("verification code extraction", () => {
  test.each([
    ["Your verification code is 482913.", "482913"],
    ["482913 is your login code", "482913"],
    ["Use this one-time passcode:\n\n482 913\n\nIt expires in 10 minutes.", "482913"],
    ["Your security code: 4829-1301", "48291301"],
    ["Enter code A7K29Q to continue", "A7K29Q"],
    ["Your PIN is 5821", "5821"],
  ])("finds the code in %p", (text, expected) => {
    expect(codeOf({ text })).toBe(expected);
  });

  test("reads the subject first", () => {
    expect(codeOf({ subject: "123456 is your GitHub code", text: "Hi there" })).toBe("123456");
  });

  test("reads HTML when there is no text part", () => {
    expect(codeOf({ html: "<p>Your code is <b>739204</b></p>" })).toBe("739204");
  });

  test.each([
    "Thanks for your order 482913. It ships tomorrow.",
    "Order #482913 confirmed",
    "Your total is $4829.00, confirm payment below",
    "Meeting at 10:30 on 12/05/2026",
    "Call us at 555 1234 for help",
    "Welcome! Your account is ready since 2026.",
    "Discount of 25% on 3 items",
    "Hello, we shipped 482913 widgets.",
  ])("returns nothing for %p", (text) => {
    expect(codeOf({ text })).toBeNull();
  });
});

describe("verification link extraction", () => {
  test("keeps verification links and drops unsubscribe and plain links", () => {
    const { links } = extractVerificationDetails({
      text: "Confirm here: https://app.test/verify?token=abc. Read https://app.test/blog",
      html: [
        '<a href="https://app.test/auth/magic?t=1&amp;u=2">Sign in</a>',
        '<a href="https://app.test/unsubscribe?token=x">Unsubscribe</a>',
        '<a href="http://app.test/verify">Insecure</a>',
      ].join(""),
    });

    expect(links).toEqual([
      "https://app.test/auth/magic?t=1&u=2",
      "https://app.test/verify?token=abc",
    ]);
  });

  test("caps the number of links", () => {
    const text = Array.from({ length: 5 }, (_, index) => `https://a.test/verify/${index}`).join(
      " ",
    );
    expect(extractVerificationDetails({ text }).links).toHaveLength(3);
  });
});
