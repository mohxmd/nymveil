import { describe, expect, test } from "bun:test";

import { NymveilError } from "./errors";
import {
  AGENT_MESSAGE_RETENTION_HOURS,
  DEFAULT_MESSAGE_RETENTION_MS,
  defaultMessageRetentionHours,
  MAX_MESSAGE_PREVIEW_LENGTH,
  MAX_MESSAGE_RETENTION_HOURS,
  messageExpiresAt,
  messageRetentionMs,
  toMessagePreview,
} from "./messages";
import { sessionCaller } from "./types";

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

describe("message retention", () => {
  test("agents default to a day, people to the maximum", () => {
    expect(
      defaultMessageRetentionHours({
        userId: "u",
        apiKeyId: "k",
        clientId: null,
        ownIdentitiesOnly: true,
      }),
    ).toBe(AGENT_MESSAGE_RETENTION_HOURS);
    expect(defaultMessageRetentionHours(sessionCaller("u"))).toBe(MAX_MESSAGE_RETENTION_HOURS);
  });

  test("the maximum matches the default retention", () => {
    expect(messageRetentionMs(MAX_MESSAGE_RETENTION_HOURS)).toBe(DEFAULT_MESSAGE_RETENTION_MS);
  });

  test.each([0, 1.5, MAX_MESSAGE_RETENTION_HOURS + 1])("rejects %p hours", (hours) => {
    expect(() => messageRetentionMs(hours)).toThrow(NymveilError);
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
