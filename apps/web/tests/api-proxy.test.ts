/// <reference types="bun" />
import { beforeEach, describe, expect, mock, test } from "bun:test";

const env: { SERVER?: { fetch(url: URL, init: RequestInit): Promise<Response> } } = {};

mock.module("$app/env/public", () => ({ PUBLIC_SERVER_URL: "https://api.test" }));
mock.module("cloudflare:workers", () => ({ env }));

const { GET, POST } = await import("../src/routes/api/[...path]/+server");

function createEvent(fetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  const request = new Request("https://web.test/api/auth/sign-in/email?redirect=1", {
    method: "POST",
    headers: {
      "cf-connecting-ip": "203.0.113.7",
      cookie: "session=abc",
      host: "web.test",
    },
    body: '{"email":"a@b.c"}',
  });

  return {
    request,
    url: new URL(request.url),
    params: { path: "auth/sign-in/email" },
    fetch,
  } as unknown as Parameters<typeof POST>[0];
}

describe("api proxy", () => {
  beforeEach(() => {
    delete env.SERVER;
  });

  test("forwards over the service binding with the caller's ip", async () => {
    const forwarded: Request[] = [];
    env.SERVER = {
      fetch: async (url, init) => {
        forwarded.push(new Request(url, init));
        return new Response("created", { status: 201 });
      },
    };
    const networkFetch = mock(async () => new Response("network"));

    const response = await POST(createEvent(networkFetch));
    const request = forwarded[0];

    expect(response.status).toBe(201);
    expect(networkFetch).not.toHaveBeenCalled();
    expect(request?.url).toBe("https://api.test/api/auth/sign-in/email?redirect=1");
    expect(request?.headers.get("cf-connecting-ip")).toBe("203.0.113.7");
    expect(request?.headers.get("cookie")).toBe("session=abc");
    expect(request?.headers.get("host")).toBeNull();
    expect(await request?.text()).toBe('{"email":"a@b.c"}');
  });

  test("falls back to the network when there is no binding", async () => {
    const networkFetch = mock(async () => new Response("network"));

    const response = await GET(createEvent(networkFetch));

    expect(await response.text()).toBe("network");
    expect(networkFetch).toHaveBeenCalledTimes(1);
  });
});
