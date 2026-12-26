import { expect, test } from "bun:test";

import { EmailRefusedError } from "../personal";
import { createCloudflarePersonalSender, createCloudflareSender } from "./cloudflare";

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

test("tells a refused personal email from one that may have left", async () => {
  const personal = {
    from: "me@example.com",
    to: "a@b.test",
    subject: "Hi",
    text: "Hi",
    headers: {},
  };
  const failWith = (code?: string) =>
    createCloudflarePersonalSender({
      send: () => Promise.reject(Object.assign(new Error("a@b.test"), code && { code })),
    })(personal).catch((error: unknown) => error);

  expect(await failWith("E_DAILY_LIMIT_EXCEEDED")).toBeInstanceOf(EmailRefusedError);
  for (const code of ["E_INTERNAL_SERVER_ERROR", undefined]) {
    const error = await failWith(code);
    expect(error).not.toBeInstanceOf(EmailRefusedError);
    expect(String(error)).not.toContain("a@b.test");
  }
});

test("returns the provider's id for a personal email", async () => {
  const send = createCloudflarePersonalSender({ send: async () => ({ messageId: "id-1" }) });
  const id = await send({
    from: "me@a.test",
    to: "a@b.test",
    subject: "",
    text: "Hi",
    headers: {},
  });
  expect(id).toBe("id-1");
});
