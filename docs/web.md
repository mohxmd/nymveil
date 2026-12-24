# Web app

`apps/web` is the SvelteKit dashboard. It renders on the server, calls the API
over HTTP, and holds no domain logic.

## Layout

```text
apps/web/src/
  app.css           Theme tokens and base styles
  hooks.server.ts   Security headers, logging, session, and access to route groups
  lib/
    api/            Types inferred from the API
    components/     Components used by two or more routes
      ui/           shadcn-svelte components
    server/         API client and session
  routes/
    (auth)/         Signed-out screens; signed-in visitors are redirected
    (app)/          Signed-in screens; everyone else is sent to /login
    api/[...path]/  Proxy to the API Worker
```

A new screen is protected by putting it in `(app)`. Keep its form schemas beside
the page and its components in a `components/` folder there. Move them to `lib/`
when a second route needs them.

## Data

- Read in `load` and write in form actions, both in `+page.server.ts`. Call the
  API there with `createApiClient(event)` and `unwrap()`, never from a component.
  The one exception is the inbox's check for new mail (`inbox/auto-refresh.ts`).
- Validate forms with Superforms and Zod, and render them with the shadcn `form`
  components.
- Don't use remote functions: they are still experimental in SvelteKit.

## Components and theme

- Add shadcn components from `apps/web` with
  `bun x shadcn-svelte@latest add <name>`. Keep product code out of
  `components/ui`; `add --overwrite` replaces local fixes, so check the diff.
- Use token classes such as `bg-background`, never fixed colors or `dark:` color
  variants. Add a missing color to `:root`, `.dark`, and `@theme inline` in
  `app.css`.
- Check every screen in light and dark.
