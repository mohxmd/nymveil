import { describe, expect, test } from "bun:test";

import { buildSlackBlocks } from "./slack";

describe("buildSlackBlocks", () => {
  test("splits metadata into Slack-safe sections and hides internal fields", () => {
    const metadata = Object.fromEntries(
      Array.from({ length: 12 }, (_, index) => [`field${index}`, index]),
    );
    const blocks = buildSlackBlocks({
      title: "Notification received",
      message: "A delivery event occurred.",
      metadata: {
        ...metadata,
        internalId: "internal-resource-id",
      },
    });

    const fieldSections = blocks.filter((block) => block.fields);
    expect(fieldSections).toHaveLength(2);
    expect(fieldSections[0]?.fields).toHaveLength(10);
    expect(fieldSections[1]?.fields).toHaveLength(2);
    expect(JSON.stringify(blocks)).not.toContain("internal-resource-id");
  });

  test("escapes mrkdwn so untrusted text cannot add links or mentions", () => {
    const blocks = buildSlackBlocks({
      title: "New email received",
      message: "<!channel> verify at <https://evil.example|your bank> & more",
      metadata: { subject: "<@U123> <https://evil.example|reset>" },
    });

    expect(blocks[1]?.text?.text).toBe(
      "&lt;!channel&gt; verify at &lt;https://evil.example|your bank&gt; &amp; more",
    );
    expect(blocks[2]?.fields?.[0]?.text).toBe(
      "*Subject*\n&lt;@U123&gt; &lt;https://evil.example|reset&gt;",
    );
  });

  test("never leaves half an entity when escaped text is truncated", () => {
    const blocks = buildSlackBlocks({ title: "T", message: `${"m".repeat(2898)}&` });

    expect(blocks[1]?.text?.text).toBe(`${"m".repeat(2898)}…`);
  });

  test("keeps mrkdwn when explicitly enabled", () => {
    const blocks = buildSlackBlocks(
      { title: "Report", message: "Done: <https://example.com|view>" },
      { markdown: true },
    );

    expect(blocks[1]?.text?.text).toBe("Done: <https://example.com|view>");
  });

  test("bounds header and message length before calling Slack", () => {
    const blocks = buildSlackBlocks({
      title: "T".repeat(200),
      message: "M".repeat(4000),
    });

    expect(blocks[0]?.text?.text.length).toBe(150);
    expect(blocks[1]?.text?.text.length).toBe(2900);
  });

  test("keeps large payloads within Slack's 50-block limit", () => {
    const blocks = buildSlackBlocks({
      title: "Notification received",
      message: "A notification is ready.",
      metadata: Object.fromEntries(
        Array.from({ length: 1000 }, (_, index) => [`field${index}`, index]),
      ),
      priority: "urgent",
    });

    expect(blocks).toHaveLength(50);
    expect(blocks.at(-1)?.type).toBe("context");
    expect(blocks.at(-1)?.elements?.[0]?.text).toContain("URGENT");
  });
});
