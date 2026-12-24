import { expect, test } from "bun:test";

import { createCloudflareSender } from "./cloudflare";

const email = { to: "alice@example.com", subject: "Hi", text: "Hi", html: "<p>Hi</p>" };

test("sends from the configured address", async () => {
  const sent: unknown[] = [];
  const send = createCloudflareSender(
    { send: async (message) => sent.push(message) },
    "noreply@example.com",
  );

  await send(email);
  expect(sent).toEqual([{ ...email, from: { name: "Nymveil", email: "noreply@example.com" } }]);
});

test("a failure names the code, never the address", async () => {
  const failure = Object.assign(new Error("alice@example.com is suppressed"), {
    code: "E_RECIPIENT_SUPPRESSED",
  });
  const send = createCloudflareSender(
    { send: () => Promise.reject(failure) },
    "noreply@example.com",
  );

  await expect(send(email)).rejects.toThrow("Email was not sent (E_RECIPIENT_SUPPRESSED).");
});
