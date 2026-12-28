# @nymveil/ui

Svelte 5 components with one shared style, built on shadcn-svelte. shadcn provides
the structure and behavior; the look comes from the tokens in `src/styles.css` and
the rules on this page.

## Using it

```css
/* app.css */
@import "tailwindcss";
@import "@nymveil/ui/styles.css";
```

```svelte
<script lang="ts">
  import { Button } from "@nymveil/ui/button";
  import * as Dialog from "@nymveil/ui/dialog";
</script>
```

An app changes the look by setting tokens after the import, such as `--ring`,
`--sidebar-primary`, or `--radius`, in `:root` and `.dark`.

Only general components belong here. Anything that knows about the product, such as
mail, identities, or the API, stays in the app.

## Adding a component

1. From `packages/ui`, run `bun x shadcn-svelte add <name>`. If it asks to
   overwrite a component that is already here, say no: that removes its styling. It also
   replaces `catalog:` versions in `package.json`: put those back and run `bun install`.
2. Replace the stock styles using the table below.
3. Check it in light and dark, with the keyboard, and at phone width.
4. Add an example in `apps/docs/src/components/showcase/examples` and list it in
   `apps/docs/src/lib/showcase.ts`. It then appears on the website at `/ui`, with its
   code. `bun run test` fails if a component has neither an example nor a reason.

Add what most projects need, such as an accordion or a progress bar, even if Nymveil doesn't
use it yet.

`bun run check` fails on fixed colors, on the stock styles below that are always wrong,
and on apps that build their own controls. For a real exception, give the reason on the
line above: `<!-- ui-ignore: the payment provider needs its own button -->`. Where a component can't run,
as in an Astro page, style a plain `<button>` with `buttonVariants()`.

| Stock shadcn                                   | Use instead                                       |
| ---------------------------------------------- | ------------------------------------------------- |
| `rounded-lg` on a control                      | `rounded-md`                                      |
| `rounded-xl` on a surface                      | `rounded-lg`                                      |
| `ring-1 ring-foreground/10` on a surface       | `border border-border/60`                         |
| `border-input bg-transparent dark:bg-input/30` | `bg-secondary`, no border                         |
| `focus-visible:ring-3 ring-ring/50`            | `focus-visible:ring-2 focus-visible:ring-ring/60` |
| `aria-invalid:ring-3 ring-destructive/20`      | `aria-invalid:ring-2 ring-destructive/60`         |
| `transition-all`                               | `transition-colors`, or name the properties       |
| `hover:bg-muted`, `data-highlighted:bg-accent` | `bg-interactive-hover` for the same state         |
| `text-secondary-foreground`                    | `text-foreground`                                 |
| `bg-black/10` with a backdrop blur             | `bg-overlay`, no blur                             |
| `shadow-md` on a menu                          | no shadow, only the border                        |

## Sizes

| Part                       | Size                                                     |
| -------------------------- | -------------------------------------------------------- |
| Button                     | `h-9 px-3.5 text-sm`; `sm` is `h-8 text-xs`, `lg` `h-10` |
| Input, select, input group | `h-8 px-3 text-xs`; `h-9 text-base` on phones            |
| Label                      | `text-xs font-medium`                                    |
| Field hint and error       | `text-[11px]`                                            |
| Dialog                     | `max-w-md`, `px-5` sides, `text-xs` title and text       |
| Menu or select row         | `min-h-8 px-2.5 text-[13px]`                             |
| Tab, segmented item        | `h-6 px-3 text-xs`, in a list with `p-1`                 |
| Popover                    | `w-72 p-4`, `text-xs` description                        |
| Badge, tooltip             | `text-xs`; a `sm` badge is `text-[10px]`                 |

A button beside an input is `size="sm"` with `class="h-9 md:h-8"`, so the two line up
at every width.

## Colors

Use token classes, never fixed colors.

| Token                                        | Use                                           |
| -------------------------------------------- | --------------------------------------------- |
| `background`, `card`, `popover`              | Page, then cards and dialogs, then menus      |
| `primary`                                    | The main action; one per view where possible  |
| `secondary`                                  | Fill of inputs, quiet buttons, neutral badges |
| `muted`, `muted-foreground`                  | Tinted areas, supporting text                 |
| `interactive-hover`, `interactive-active`    | Hover and press on anything clickable         |
| `success`, `warning`, `destructive`          | Status and danger, never decoration           |
| `info`                                       | Status dots for something in progress         |
| `brand-amber`, `brand-coral`, `brand-purple` | Brand accents                                 |
| `ring`                                       | Keyboard focus                                |
| `overlay`                                    | The shade behind dialogs                      |

To add a token, define it in `:root` and `.dark`, and map it in `@theme inline`.

Use `chart-1` to `chart-5` in that order: neighbors stay easy to tell apart for people who
are color-blind.

Text needs a contrast of at least 4.5:1. Plain `success` and `warning` text is too
faint on a tint, so use the `Badge` variants, which darken it.

## Components

- **Buttons:** `default` for the main action, `outline` for the rest, `ghost` for icons in
  rows and toolbars, and `destructive` only for actions that can't be undone. For a
  dangerous action that shouldn't stand out, add `tone="destructive"` to a quiet button.
  Set `loading` while a form submits.
- **Inputs, selects, and text areas** stay at `text-base` on phones: iOS zooms in on
  anything smaller.
- **Selects:** `Select.Simple` for a plain list; build it from the parts for icons or groups.
  Values are strings. Use `NativeSelect` for very long lists, such as countries, or where
  a page must work without JavaScript. Both show `chevrons-up-down`.
- **Badges** show status: `success` for verified or delivered, `warning` for
  waiting on someone, `destructive` for failed or ended, `outline` for plain facts.
- **Status dots** go beside text that says the same thing, never alone. Use `pulse`
  only while something is happening.
- **Change badges** are for a number compared with an earlier one. Set `lowerIsBetter`
  when going down is good, such as for errors.
- **Segmented controls** switch between views of one list with `Root` and `Item`, which are
  links, so each view has its own URL. For a value, use `Picker` and `Option`.
- **Tabs** switch between panels on one page. If each view should have its own URL, use a
  segmented control. The `line` variant is for the top of a large area.
- **Copy buttons** confirm with a toast, so the app needs a `Toaster` in its layout.
- **Checkboxes and switches** take a `label` and a `description`. Use those instead of
  building the row yourself.
- **Empty states** use the `icon` media when there is nothing yet, and `error` when
  something didn't load.
- **Cards** have a tinted header, one or more `Card.Content` parts with a line between
  them, and a hatched footer. A list goes in a single part with `p-0`, and a form puts its button in `Card.Footer`. Copy the
  [API keys page](<../../apps/web/src/routes/(app)/settings/api-keys/+page.svelte>).
- **Confirmations** use `AlertDialog`, other dialogs `Dialog`.
- **Type** is Geist. Use `font-mono` (Geist Mono) for addresses, codes, and keys.
- **Icons** come from Lucide. An icon-only button needs an `aria-label`.
- **Loading** is a `Spinner`. `DotLoader` is only for an AI that is thinking.
- **Code** in a sentence is a plain `<code>`. Add classes only for another look.
- **High contrast** makes borders and supporting text stronger by itself. A new control
  without a border needs `contrast-more:inset-ring contrast-more:inset-ring-border`.
- **Motion** is 100 to 200 ms. Respect `motion-reduce` on anything that moves or
  scales.

## Effects

Classes from `src/effects.css`. Use one per view, and never behind a paragraph: they
make text harder to read.

| Class          | Use                                                                 |
| -------------- | ------------------------------------------------------------------- |
| `hatched`      | Footer of a card or dialog; with a color, a short notice            |
| `dotted`       | Behind a chart, an icon, or a big number, together with `bg-accent` |
| `grid-lines`   | Behind the top of a page, on its own layer with faded edges         |
| `corner-marks` | Around the one box that should stand out                            |

`hatched` takes any color token, as in `hatched hatched-warning`.

## License

[MIT](./LICENSE). Based on [shadcn-svelte](https://github.com/huntabyte/shadcn-svelte),
also MIT, whose notice is in the same file.
