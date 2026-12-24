import { expect, test } from "bun:test";

import { createEmails } from "./create-emails";
import type { Email } from "./types";

test("every email carries its link in both the HTML and the text", async () => {
  const sent: Email[] = [];
  const emails = createEmails(async (email) => void sent.push(email));
  const link = { to: "alice@example.com", url: "https://nymveil.test/open?token=a&next=/b" };

  for (const send of Object.values(emails)) await send(link);

  expect(sent).toHaveLength(Object.keys(emails).length);
  for (const { to, html, text } of sent) {
    expect(to).toBe(link.to);
    expect(html).toContain('href="https://nymveil.test/open?token=a&amp;next=/b"');
    expect(text).toContain(link.url);
  }
});
