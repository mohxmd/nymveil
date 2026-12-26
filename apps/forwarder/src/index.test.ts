import { afterEach, expect, mock, spyOn, test } from "bun:test";

import worker from "./index";

const env = { NYMVEIL_URL: "https://nymveil.test/", FORWARDING_KEY: "nvf_secret\n" };
const raw = "Subject: Hi\r\n\r\nHello";

const fetchSpy = spyOn(globalThis, "fetch");
afterEach(() => void fetchSpy.mockReset());

function answer(response: Response | Error) {
  fetchSpy.mockImplementation((async () => {
    if (response instanceof Error) throw response;
    return response;
  }) as unknown as typeof fetch);
}

const failure = (status: number, code: string) =>
  Response.json({ error: { code, message: "" } }, { status });

function receive() {
  const setReject = mock((_reason: string) => {});
  const message = {
    from: "bounce+ü@shop.test",
    to: "hello@ali.test",
    raw: new Blob([raw]).stream(),
    rawSize: raw.length,
    setReject,
  } as unknown as ForwardableEmailMessage;
  return { setReject, done: worker.email(message, env) };
}

test("passes the message on with its envelope and key", async () => {
  answer(Response.json({ received: true }, { status: 202 }));
  const { setReject, done } = receive();
  await done;

  const [url, init] = fetchSpy.mock.calls[0]!;
  expect(String(url)).toBe("https://nymveil.test/api/inbound");
  expect(init).toMatchObject({
    method: "POST",
    redirect: "manual",
    headers: {
      authorization: "Bearer nvf_secret",
      "x-email-from": "bounce%2B%C3%BC%40shop.test",
      "x-email-to": "hello%40ali.test",
      "x-email-size": String(raw.length),
    },
  });
  expect(await new Response(init!.body as ReadableStream).text()).toBe(raw);
  expect(setReject).not.toHaveBeenCalled();
});

test.each([
  ["too large", failure(413, "bad_request")],
  ["over the daily limit", failure(403, "quota_exceeded")],
])("bounces a message that is %s", async (_name, response) => {
  answer(response);
  const { setReject, done } = receive();
  await done;
  expect(setReject).toHaveBeenCalledTimes(1);
});

test.each([
  ["Nymveil can't be reached", new Error("connection refused")],
  ["Nymveil has a problem", failure(500, "internal_error")],
  ["there are too many requests", failure(429, "rate_limited")],
  ["the key is wrong", failure(401, "unauthenticated")],
  ["the key is for another domain", failure(403, "forbidden")],
  ["the address redirects", new Response(null, { status: 302 })],
  ["the address is another website", new Response("<h1>Welcome</h1>")],
])("asks the sender to try again when %s", async (_name, response) => {
  answer(response);
  const { setReject, done } = receive();
  expect(done).rejects.toThrow();
  await done.catch(() => {});
  expect(setReject).not.toHaveBeenCalled();
});
