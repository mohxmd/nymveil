# @nymveil/email

The emails Nymveil sends, written with [React Email](https://react.email), and the providers
that deliver them.

```ts
const emails = createEmails(createCloudflareSender(env.EMAIL, "noreply@example.com"));
await emails.sendPasswordReset({ to, url });
```

- **Add an email:** create it in `src/emails` with the shared `Layout`, and add a method to
  `createEmails`. `bun run preview` shows every email in the browser while you edit.
- **Add a provider:** write a function in `src/providers` that returns a `SendEmail`. Its errors
  are logged, so leave addresses and content out of them.
