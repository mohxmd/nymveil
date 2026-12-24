import { describe, expect, test } from "bun:test";

import { parseMessageSearch } from "./message-search";

const empty = {
  words: [],
  from: [],
  to: [],
  subject: [],
  unread: null,
  hasAttachment: false,
  after: null,
  before: null,
};

describe("parseMessageSearch", () => {
  test("splits plain words and keeps quoted ones together", () => {
    expect(parseMessageSearch('  order "50% off"  shop.test ')).toEqual({
      ...empty,
      words: ["order", "50% off", "shop.test"],
    });
    expect(parseMessageSearch(' "" ')).toEqual(empty);
  });

  test("reads every filter, in any case, next to words", () => {
    expect(
      parseMessageSearch(
        'From:github to:shop subject:"your code" is:UNREAD has:attachment after:2026-12-01 before:2026-12-24 invoice',
      ),
    ).toEqual({
      words: ["invoice"],
      from: ["github"],
      to: ["shop"],
      subject: ["your code"],
      unread: true,
      hasAttachment: true,
      after: new Date("2026-12-01T00:00:00.000Z"),
      before: new Date("2026-12-24T00:00:00.000Z"),
    });
    expect(parseMessageSearch("is:read").unread).toBe(false);
  });

  test("searches for anything that is not a valid filter as typed", () => {
    for (const text of [
      "https://shop.test",
      "ticket:42",
      "from:",
      "is:starred",
      "before:yesterday",
      "after:2026-02-30",
      "after:2026-13-01",
    ]) {
      expect(parseMessageSearch(text)).toEqual({ ...empty, words: [text] });
    }
  });
});
