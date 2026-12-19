import { describe, expect, test } from "bun:test";

import { htmlToText, normalizeText, textToSafeHtml } from "./text";

describe("lib/text", () => {
  test("normalizes whitespace and strips control characters", () => {
    expect(normalizeText("  a\r\n\r\n\r\n\r\nb\t\tc\u0000\u0007 ")).toBe("a\n\nb c");
    expect(normalizeText(" \u0000 ")).toBeNull();
    expect(normalizeText(undefined)).toBeNull();
  });

  test("drops scripts, styles and comments and keeps block structure", () => {
    const html = `<style>p{}</style><p>Hello <b>there</b></p><!-- x --><script>alert(1)</script><div>Bye</div>`;
    expect(htmlToText(html)).toBe("Hello there\n\nBye");
  });

  test("treats quoted > inside attributes as part of the tag", () => {
    expect(htmlToText(`<a title="1 > 0">link</a>`)).toBe("link");
  });

  test("keeps a stray < as text", () => {
    expect(htmlToText("1 < 2")).toBe("1 < 2");
  });

  test("escapes text before producing HTML", () => {
    expect(textToSafeHtml(`<img src=x onerror="a">\nok`)).toBe(
      "&lt;img src=x onerror=&quot;a&quot;&gt;<br>ok",
    );
  });
});
