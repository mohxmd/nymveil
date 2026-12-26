import { describe, expect, test } from "bun:test";

import { checkSharedName, normalizeChosenName } from "./names";

describe("chosen names", () => {
  test("accepts ordinary names in lower case", () => {
    expect(normalizeChosenName(" Netflix ")).toBe("netflix");
    expect(normalizeChosenName("first.last_2-x")).toBe("first.last_2-x");
    expect(normalizeChosenName("a")).toBe("a");
  });

  test.each(["", "a b", "a@b", ".a", "a-", "a..b", "a+b", "é", "a".repeat(65)])(
    "refuses %p",
    (name) => {
      expect(() => normalizeChosenName(name)).toThrow("Use letters and numbers");
    },
  );

  test("shared domains keep back short, official and brand names", () => {
    for (const name of ["support", "no-reply", "n.o.r.e.p.l.y", "paypal", "nymveil-team"]) {
      expect(() => checkSharedName(name)).toThrow("reserved");
    }
    expect(() => checkSharedName("a.b")).toThrow("at least 3");
    expect(() => checkSharedName("mohammed")).not.toThrow();
  });
});
