import { describe, expect, test } from "bun:test";

import {
  DEFAULT_MESSAGE_RETENTION_MS,
  MAX_MESSAGE_PREVIEW_LENGTH,
  messageExpiresAt,
  toMessagePreview,
} from "./messages";

describe("messageExpiresAt", () => {
  test("adds the default retention", () => {
    const createdAt = new Date("2026-12-01T00:00:00.000Z");
    expect(messageExpiresAt(createdAt).getTime()).toBe(
      createdAt.getTime() + DEFAULT_MESSAGE_RETENTION_MS,
    );
  });

  test("rejects a non-positive retention", () => {
    expect(() => messageExpiresAt(new Date(), 0)).toThrow(TypeError);
  });
});

describe("toMessagePreview", () => {
  test("collapses whitespace", () => {
    expect(toMessagePreview("  Hello\n\n  world\t! ")).toBe("Hello world !");
  });

  test("returns null for empty text", () => {
    expect(toMessagePreview("   ")).toBeNull();
    expect(toMessagePreview(null)).toBeNull();
  });

  test("cuts long text without splitting a character", () => {
    const preview = toMessagePreview("😀".repeat(MAX_MESSAGE_PREVIEW_LENGTH + 10));
    expect(Array.from(preview ?? "")).toHaveLength(MAX_MESSAGE_PREVIEW_LENGTH);
    expect(preview?.endsWith("…")).toBe(true);
  });
});
