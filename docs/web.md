# Web app

`apps/web` is the SvelteKit dashboard. It renders on the server, calls the API
over HTTP, and holds no domain logic.

## Layout

```text
apps/web/src/
  app.css           Theme tokens and base styles
  hooks.server.ts   Logging, session, and access to route groups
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

A new screen is protected by putting it in `(app)`. Keep its form schemas and
components in the route's folder, and move them to `lib/` when a second route
needs them. Up to three components sit beside the page; from four on, put them in
a `components/` folder there.

## Data

- Read in `load` and write in form actions, both in `+page.server.ts`. Call the
  API there with `createApiClient(event)` and `unwrap()`, never from a component.
- Validate forms with Superforms and Zod, and render them with the shadcn `form`
  components.
- Remote functions are experimental in SvelteKit, so we don't use them yet.

## Components and theme

- Add shadcn components from `apps/web` with
  `bun x shadcn-svelte@latest add <name>`. Keep product code out of
  `components/ui`; `add --overwrite` replaces local fixes, so check the diff.
- Use token classes such as `bg-background`, never fixed colors or `dark:` color
  variants. Add a missing color to `:root`, `.dark`, and `@theme inline` in
  `app.css`.
- Check every screen in light and dark.
