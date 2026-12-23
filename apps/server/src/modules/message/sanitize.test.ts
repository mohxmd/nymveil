import { describe, expect, test } from "bun:test";

import { sanitizeEmailHtml } from "./sanitize";

async function clean(html: string, resolveContentId?: (id: string) => string | null) {
  return sanitizeEmailHtml(html, { resolveContentId });
}

describe("email HTML sanitizer", () => {
  test("drops scripts, frames, forms controls and event handlers", async () => {
    const { html } = await clean(
      [
        "<p onclick=\"steal()\" onMouseOver='x()'>Hi</p>",
        "<script>steal()</script>",
        '<iframe src="https://evil.test"></iframe>',
        "<svg><script>x()</script></svg>",
        '<form action="https://evil.test"><input name="password"><button>Go</button></form>',
        '<meta http-equiv="refresh" content="0;url=https://evil.test">',
        '<base href="https://evil.test/">',
      ].join(""),
    );

    expect(html).toBe("<p>Hi</p>Go");
  });

  test("removes comments, including Outlook conditional markup", async () => {
    const { html } = await clean("<p>a</p><!--[if mso]><script>x()</script><![endif]-->");
    expect(html).toBe("<p>a</p>");
  });

  test("keeps safe links, opens them in a new tab, and drops script URLs", async () => {
    const { html } = await clean(
      [
        '<a href="https://shop.test/order">Order</a>',
        '<a href=" JavaScript:alert(1)">Bad</a>',
        '<a href="data:text/html,<script>x()</script>">Data</a>',
        '<a href="mailto:help@shop.test">Mail</a>',
      ].join(""),
    );

    expect(html).toBe(
      [
        '<a href="https://shop.test/order" target="_blank" rel="noopener noreferrer nofollow">Order</a>',
        "<a>Bad</a>",
        "<a>Data</a>",
        '<a href="mailto:help@shop.test" target="_blank" rel="noopener noreferrer nofollow">Mail</a>',
      ].join(""),
    );
  });

  test("blocks remote images and tracking pixels and counts them", async () => {
    const result = await clean(
      [
        '<img src="https://track.test/pixel.gif" width="1">',
        '<img src="//cdn.test/logo.png" srcset="https://cdn.test/logo@2x.png 2x">',
        '<table background="https://cdn.test/bg.png"><tr><td>x</td></tr></table>',
        '<img src="data:image/png;base64,AAAA">',
        '<img src="data:image/svg+xml;base64,AAAA">',
      ].join(""),
    );

    expect(result.blockedRemoteContent).toBe(3);
    expect(result.html).not.toContain("track.test");
    expect(result.html).not.toContain("cdn.test");
    expect(result.html).toContain('src="data:image/png;base64,AAAA"');
    expect(result.html).not.toContain("svg+xml");
  });

  test("embeds resolved remote images and still counts the blocked ones", async () => {
    const asked: string[] = [];
    const result = await sanitizeEmailHtml(
      [
        '<img src="//cdn.test/logo.png?a=1&amp;b=2">',
        "<p style=\"background: url('https://cdn.test/bg.png')\">x</p>",
        '<img src="https://gone.test/x.png">',
      ].join(""),
      {
        resolveRemoteImage: (url) => {
          asked.push(url);
          return url.includes("cdn.test") ? "data:image/png;base64,CCCC" : null;
        },
      },
    );

    expect(asked).toEqual([
      "https://cdn.test/logo.png?a=1&b=2",
      "https://cdn.test/bg.png",
      "https://gone.test/x.png",
    ]);
    expect(result.html.match(/base64,CCCC/g)).toHaveLength(2);
    expect(result.html).not.toContain(".test");
    expect(result.blockedRemoteContent).toBe(1);
  });

  test("stops embedding an image that is repeated to exhaust memory", async () => {
    const large = `data:image/png;base64,${"A".repeat(4 * 1024 * 1024)}`;
    const { html } = await clean('<img src="cid:a">'.repeat(100), () => large);
    expect(html.length).toBeLessThan(20 * 1024 * 1024);
  });

  test("resolves inline cid images", async () => {
    const { html } = await clean('<img src="cid:logo@shop">', (id) =>
      id === "logo@shop" ? "data:image/png;base64,BBBB" : null,
    );
    expect(html).toBe('<img src="data:image/png;base64,BBBB">');
  });

  test("blocks remote URLs and imports in CSS, even when escaped", async () => {
    const result = await clean(
      [
        "<style>@import url(https://evil.test/a.css); body { background: url('https://track.test/b.png') } p { color: red }</style>",
        '<p style="background-image: u\\72l(https://track.test/c.png); color: blue">x</p>',
        '<div style="width: expression(alert(1))">y</div>',
      ].join(""),
    );

    expect(result.html).not.toContain("evil.test");
    expect(result.html).not.toContain("url('https://track.test");
    // With the escape removed, `u72l(` is not a CSS function and loads nothing.
    expect(result.html).toContain("u72l(");
    expect(result.html).not.toContain("expression");
    expect(result.html).toContain("p { color: red }");
    expect(result.html).toContain("color: blue");
    expect(result.blockedRemoteContent).toBe(2);
  });

  test("decodes entities before checking attributes", async () => {
    const result = await clean(
      [
        '<p style="background:url&#40;https://track.test/a.png&#41;; font-family:&quot;Segoe UI&quot;">a</p>',
        '<a href="javascript&colon;alert(1)">b</a>',
        '<a href="&#104;ttps://shop.test/?a=1&amp;b=2">c</a>',
        '<img src="https&#58;//track.test/p.gif">',
      ].join(""),
    );

    expect(result.html).not.toContain("track.test");
    expect(result.html).not.toContain("javascript");
    expect(result.html).toContain("font-family:&quot;Segoe UI&quot;");
    expect(result.html).toContain('href="https://shop.test/?a=1&amp;b=2"');
    expect(result.blockedRemoteContent).toBe(2);
  });

  test("never lets a style block close early", async () => {
    const { html } = await clean('<style>p { content: "<\\/style><script>x()</script>" }</style>');
    expect(html).not.toContain("<script");
    expect(html.match(/<\/style>/g)).toHaveLength(1);
  });
});
