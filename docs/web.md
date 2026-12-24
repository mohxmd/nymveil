# Web app

`apps/web` is the SvelteKit dashboard. It renders on the server, calls the API
over HTTP, and holds no domain logic.

## Layout

```text
apps/web/src/
  app.css           Imports Tailwind and @nymveil/ui
  hooks.server.ts   Security headers, logging, cross-site checks, session, and access to route groups
  lib/
    api/            Types inferred from the API
    components/     Components used by two or more routes
    server/         API client and session
  routes/
    (auth)/         Sign-in screens and the pages that account emails link to
    (app)/          Signed-in screens; everyone else is sent to /login
    api/[...path]/  Proxy to the API Worker; `mcp/` and `.well-known/` are too
```

A new screen is protected by putting it in `(app)`. Keep its form schemas beside
the page and its components in a `components/` folder there. Move them to `lib/`
when a second route needs them.

The sidebar is listed in `(app)/navigation.ts`. Screens for daily use go in
`navigation`; what people set up once goes under `settings/` and in
`settingsNavigation`, which replaces the main sidebar there. To announce a screen
from the roadmap before it exists, list it with `soon: true`: it shows greyed out.
Remove the flag when you add the page.

## Data

- Read in `load` and write in form actions, both in `+page.server.ts`. Call the
  API there with `createApiClient(event)` and `unwrap()`, never from a component.
  The one exception is the inbox's check for new mail (`inbox/auto-refresh.ts`).
- Validate forms with Superforms and Zod, and render them with the `form`
  components from `@nymveil/ui`.
- Don't use remote functions: they are still experimental in SvelteKit.

## Connecting apps

An app that wants to use the MCP server sends its user to `/login` or `/connect`
with a signed request in the address. The sign-in pages pass that request along
(`lib/server/auth/connect-request.ts`) until `/connect` asks the user to allow it.

## Components and theme

- Buttons, inputs, dialogs, and the theme come from
  [`@nymveil/ui`](../packages/ui/README.md). Follow its rules when adding or
  changing a component, and keep product code out of it.
- Check every screen in light and dark.
