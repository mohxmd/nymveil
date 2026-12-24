# @nymveil/ui

Svelte 5 components with one shared style, built on shadcn-svelte. shadcn provides
the structure and behavior; the look comes from the tokens in `src/styles.css` and
the rules on this page.

The look is compact and quiet: cool greys, small corners, filled inputs, and
color only where it means something.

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
   overwrite a component that is already here, say no: that removes its styling.
2. Replace the stock styles using the table below.
3. Compare it with `button`, `input`, and `dialog`, which follow every rule here.
4. Check it in light and dark, with the keyboard, and at phone width.

Delete components nothing uses. Adding one back takes a single command.

| Stock shadcn                                   | Use instead                                       |
| ---------------------------------------------- | ------------------------------------------------- |
| `rounded-lg` on a control                      | `rounded-md`                                      |
| `rounded-xl` on a surface                      | `rounded-lg`                                      |
| `ring-1 ring-foreground/10` on a surface       | `border border-border/60`                         |
| `border-input bg-transparent dark:bg-input/30` | `border-transparent bg-secondary`                 |
| `focus-visible:ring-3 ring-ring/50`            | `focus-visible:ring-2 focus-visible:ring-ring/60` |
| `hover:bg-muted`, `focus:bg-accent`            | `bg-interactive-hover` for the same state         |
| `text-secondary-foreground`                    | `text-foreground`                                 |
| `bg-black/10` with a backdrop blur             | `bg-black/40`, no blur                            |

## Sizes

| Part                       | Size                                                     |
| -------------------------- | -------------------------------------------------------- |
| Button                     | `h-9 px-3.5 text-sm`; `sm` is `h-8 text-xs`, `lg` `h-10` |
| Input, select, input group | `h-8 px-3 text-xs`; `h-9 text-base` on phones            |
| Label                      | `text-xs font-medium`                                    |
| Field hint and error       | `text-[11px]`                                            |
| Dialog                     | `max-w-md`, `px-5` sides, `text-xs` title and text       |
| Menu row                   | `min-h-8 px-2.5 text-[13px]`                             |
| Badge, tooltip             | `text-xs`                                                |

A button beside an input is `size="sm"` with `class="h-9 md:h-8"`, so the two line up
at every width.

## Colors

Use token classes, never fixed colors.

| Token                                     | Use                                           |
| ----------------------------------------- | --------------------------------------------- |
| `background`, `card`, `popover`           | Page, then cards and dialogs, then menus      |
| `primary`                                 | The main action; one per view where possible  |
| `secondary`                               | Input fill, secondary buttons, neutral badges |
| `muted`, `muted-foreground`               | Tinted areas, supporting text                 |
| `interactive-hover`, `interactive-active` | Hover and press on anything clickable         |
| `success`, `warning`, `destructive`       | Status and danger, never decoration           |
| `ring`                                    | Keyboard focus                                |

To add a token, define it in `:root` and `.dark`, and map it in `@theme inline`.

Text needs a contrast of at least 4.5:1. Plain `success` and `warning` text is too
faint on a tint, so use the `Badge` variants, which darken it.

## Components

- **Buttons** are semibold and shrink slightly when pressed. Use `default` for the
  main action, `outline` for the rest, `ghost` for icons in rows and
  toolbars, and `destructive` only for actions that can't be undone. `outline` has no
  border; it is `secondary` with a lighter fill in dark mode, where `secondary`
  disappears against a dialog footer.
- **Loading:** set `loading` on the button. It is disabled, keeps its width, and shows
  a spinner in place of the label.
- **Inputs, selects, and text areas** are filled and have no visible border. Keep
  their text at `text-base` on phones: iOS zooms in on anything smaller.
- **Badges** show status: `success` for verified or delivered, `warning` for
  waiting on someone, `destructive` for failed or ended, `outline` for plain facts.
- **Status dots** go beside text that says the same thing, never alone. Use `pulse`
  only while something is happening.
- **Segmented controls** switch between views of one list. Items are links, so each
  view has its own URL.
- **Cards** are a grey frame. `Card.Header` holds the title, description and one small
  `Card.Action`; each `Card.Content` is a panel inside the frame, and there can be
  several. A form puts its button in `Card.Footer`.
- **Lists** go in one `Card.Content class="p-0"`, as a `divide-y divide-border/60` list
  with `px-4 py-3` rows: `text-sm font-medium` for the name, `text-xs` below it.
- **Dialogs** have a tinted header and footer (`bg-muted`), with `hatched` lines on the
  footer. Confirmations use `AlertDialog`, which has the footer only. Use `hatched`
  nowhere else except card footers.
- **Menus** have rows at least `min-h-8` tall, highlighted with
  `interactive-hover`.
- **Type** is Geist. Use `font-mono` (Geist Mono) for addresses, codes, and keys.
- **Icons** come from Lucide, `size-4` by default. An icon-only button needs an
  `aria-label`.
- **Motion** is 100 to 200 ms. Respect `motion-reduce` on anything that moves or
  scales.
