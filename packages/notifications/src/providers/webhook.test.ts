import { afterEach, describe, expect, mock, test } from "bun:test";

import type { SafeFetchInit } from "../http";

const safeFetchMock = mock((_url: string, _init?: SafeFetchInit) =>
  Promise.resolve(new Response(null, { status: 204 })),
);

class MockUrlValidationError extends Error {}

mock.module("../http", () => ({
  safeFetch: safeFetchMock,
  UrlValidationError: MockUrlValidationError,
}));

const { WebhookProvider } = await import("./webhook");

describe("WebhookProvider", () => {
  afterEach(() => {
    safeFetchMock.mockClear();
    safeFetchMock.mockImplementation((_url: string, _init?: SafeFetchInit) =>
      Promise.resolve(new Response(null, { status: 204 })),
    );
  });

  test("sends falsy transformed bodies", async () => {
    const provider = new WebhookProvider({
      transformPayloadAction: () => false,
      url: "https://example.com/hooks",
    });

    const result = await provider.send({ title: "Delivery", message: "Ready" });
    const [, init] = safeFetchMock.mock.calls[0] as [string, SafeFetchInit];

    expect(result.success).toBe(true);
    expect(init.body).toBe("false");
  });

  test("removes unsafe webhook headers", async () => {
    const provider = new WebhookProvider({
      headers: {
        Authorization: "secret",
        "Content-Type": "text/plain",
        "X-Allowed": "value",
        "X-Bad": "line\nvalue",
      },
      url: "https://example.com/hooks",
    });

    await provider.send({ title: "Delivery", message: "Ready" });
    const [, init] = safeFetchMock.mock.calls[0] as [string, SafeFetchInit];

    expect(init.headers).toEqual({
      "Content-Type": "application/json",
      "X-Allowed": "value",
    });
  });

  test("does not retry permanent HTTP failures", async () => {
    safeFetchMock.mockImplementationOnce(() =>
      Promise.resolve(new Response("invalid", { status: 404 })),
    );
    const provider = new WebhookProvider({
      retries: 2,
      retryDelay: 1,
      url: "https://example.com/hooks",
    });

    const result = await provider.send({ title: "Delivery", message: "Ready" });

    expect(result.success).toBe(false);
    expect(safeFetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("WebhookProvider signing", () => {
  test("signs each request with Standard Webhooks headers and a stable id", async () => {
    const { generateWebhookSecret, verifyWebhook } = await import("../signing");
    const secret = generateWebhookSecret();
    const provider = new WebhookProvider({
      signingSecret: secret,
      url: "https://example.com/hooks",
    });

    await provider.send({ id: "attempt-1", title: "Delivery", message: "Ready" });
    const [, init] = safeFetchMock.mock.calls.at(-1) as [string, SafeFetchInit];
    const headers = new Headers(init.headers);

    expect(headers.get("webhook-id")).toBe("attempt-1");
    expect(await verifyWebhook(secret, headers, init.body as string)).toBe(true);
    expect(await verifyWebhook(secret, headers, `${init.body} `)).toBe(false);
    expect(await verifyWebhook(generateWebhookSecret(), headers, init.body as string)).toBe(false);
  });

  test("custom headers cannot override the signature headers", async () => {
    const provider = new WebhookProvider({
      headers: { "webhook-signature": "v1,forged" },
      url: "https://example.com/hooks",
    });

    await provider.send({ title: "Delivery", message: "Ready" });
    const [, init] = safeFetchMock.mock.calls.at(-1) as [string, SafeFetchInit];
    expect(new Headers(init.headers).get("webhook-signature")).toBeNull();
  });
});
