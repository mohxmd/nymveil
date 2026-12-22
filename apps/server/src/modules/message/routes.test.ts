import { describe, expect, test } from "bun:test";

import type { MessageService } from "#modules/message/service";
import { createTestApp } from "#tests/_helpers";

function createApp(getAttachment: MessageService["getAttachment"]) {
  return createTestApp({ messages: { getAttachment } as unknown as MessageService });
}

describe("attachment download", () => {
  test("serves sender-typed files as sandboxed, uncached downloads", async () => {
    const app = createApp(async () => ({
      filename: "invoice.html",
      mimeType: "text/html",
      bytes: new TextEncoder().encode("<script>alert(1)</script>"),
    }));

    const response = await app.request("/api/messages/m1/attachments/0");

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(response.headers.get("Content-Disposition")).toStartWith(
      'attachment; filename="invoice.html"',
    );
    expect(response.headers.get("Content-Security-Policy")).toContain("sandbox");
    expect(response.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await response.text()).toBe("<script>alert(1)</script>");
  });

  test("passes the caller and a numeric index to the service", async () => {
    let received: unknown;
    const app = createApp(async (caller, messageId, index) => {
      received = { userId: caller.userId, messageId, index };
      return { filename: null, mimeType: "application/pdf", bytes: new Uint8Array([1]) };
    });

    await app.request("/api/messages/m1/attachments/3");
    expect(received).toEqual({ userId: "user-1", messageId: "m1", index: 3 });
  });

  test.each(["-1", "abc", "1000"])("rejects index %s", async (index) => {
    const app = createApp(async () => {
      throw new Error("must not be called");
    });
    const response = await app.request(`/api/messages/m1/attachments/${index}`);
    expect(response.status).toBe(400);
  });
});
