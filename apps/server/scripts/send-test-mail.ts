/**
 * Sends sample mail through the local Worker's real inbound pipeline.
 *
 *   bun run mail:test github-k7x2@example.com
 */
const [to = "", origin = "http://localhost:3000"] = Bun.argv.slice(2);
if (!to) {
  console.error("Usage: bun run mail:test <identity address> [api origin]");
  process.exit(1);
}

const samples = [
  {
    from: "receipts@shop.example",
    headers: [
      "Subject: Your receipt",
      "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="mixed"',
    ],
    body: [
      "--mixed",
      "Content-Type: text/plain; charset=utf-8",
      "",
      "Hi,",
      "",
      "Thanks for your purchase. Your receipt is attached.",
      "--mixed",
      "Content-Type: text/csv",
      'Content-Disposition: attachment; filename="receipt.csv"',
      "",
      "item,price",
      "Notebook,12.00",
      "--mixed--",
    ],
  },
  {
    from: "news@weekly.example",
    headers: ["Subject: This week in design", "Content-Type: text/html; charset=utf-8"],
    body: [
      '<h1 style="color:#0f766e">This week in design</h1>',
      "<p>Five short reads for a slow Sunday.</p>",
      '<img src="https://weekly.example/open.gif" alt="">',
      '<p><a href="https://weekly.example/issues/42">Read the issue</a></p>',
    ],
  },
  {
    from: "noreply@accounts.example",
    headers: ["Subject: Confirm your email", "Content-Type: text/html; charset=utf-8"],
    body: [
      "<p>Your verification code is <strong>482913</strong>.</p>",
      '<p>Or <a href="https://accounts.example/verify?token=abc123">confirm your email</a>.</p>',
    ],
  },
];

for (const { from, headers, body } of samples) {
  const url = new URL("/cdn-cgi/handler/email", origin);
  url.search = new URLSearchParams({ from, to }).toString();

  const response = await fetch(url, {
    method: "POST",
    body: [
      `From: ${from}`,
      `To: ${to}`,
      `Message-ID: <${crypto.randomUUID()}@${from.split("@")[1]}>`,
      `Date: ${new Date().toUTCString()}`,
      ...headers,
      "",
      ...body,
      "",
    ].join("\r\n"),
  });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
}

console.log(`Sent ${samples.length} messages to ${to}. An address that isn't active gets nothing.`);

export {};
