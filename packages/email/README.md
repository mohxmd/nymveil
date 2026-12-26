# @nymveil/email

The emails Nymveil sends, written with [React Email](https://react.email), and the providers
that deliver them.

```ts
const emails = createEmails(createCloudflareSender(env.EMAIL, "noreply@example.com"));
await emails.sendPasswordReset({ to, url });
```

Emails that people write themselves have no template. Their types are in `@nymveil/email/personal`,
apart from the templates, so code that needs only those doesn't load React.

- **Add an email:** create it in `src/emails` with the shared `Layout`, and add a method to
  `createEmails`. `bun run preview` shows every email in the browser while you edit.
- **Add a provider:** write a function in `src/providers` that returns a `SendEmail`. Its errors
  are logged, so leave addresses and content out of them. For personal email, return a
  `SendPersonalEmail` that throws `EmailRefusedError` only when the email certainly did not leave.
