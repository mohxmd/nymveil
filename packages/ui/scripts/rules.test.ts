import { describe, expect, test } from "bun:test";

import { findViolations } from "./rules";

const inApp = (source: string) => findViolations(source, { inKit: false });
const inKit = (source: string) => findViolations(source, { inKit: true });

describe("colors", () => {
  test.each([
    'class="bg-red-500"',
    'class="dark:hover:text-zinc-400/50"',
    'class="border-t-blue-600!"',
    'class="bg-black/40"',
    'class="bg-[#14a0aa]"',
    'class="shadow-[0_1px_rgb(0_0_0/0.1)]"',
    'style="color: #fff"',
    'fill="#ffffff"',
  ])("rejects %s, in the kit too", (source) => {
    expect(inApp(source)).toHaveLength(1);
    expect(inKit(source)).toHaveLength(1);
  });

  test.each([
    'class="bg-primary text-muted-foreground/70"',
    'class="text-[color-mix(in_srgb,var(--success)_65%,var(--foreground))]"',
    'href="#add"',
    'import { crypto } from "#lib/crypto.ts"',
    'class="whitespace-nowrap"',
  ])("accepts %s", (source) => {
    expect(inApp(source)).toEqual([]);
  });
});

test("rejects stock shadcn styles", () => {
  const stock = "aria-invalid:ring-3 transition-all focus-visible:ring-ring/50 hover:bg-muted";
  expect(inKit(`class="${stock}"`)).toHaveLength(4);
  const menu = "ring-[3px] shadow-md data-highlighted:bg-accent";
  expect(inKit(`class="${menu}"`)).toHaveLength(3);
  expect(inKit('class="ring-2 ring-ring/60 transition-colors bg-muted"')).toEqual([]);
});

describe("controls", () => {
  test("only the kit builds them", () => {
    expect(inApp("<button>Save</button>")).toHaveLength(1);
    expect(inApp('import { Dialog } from "bits-ui";')).toHaveLength(1);
    expect(inKit('import { Dialog } from "bits-ui";\n<button>Save</button>')).toEqual([]);
  });

  test("a button with the kit's styles is fine", () => {
    const source = `<button
  onclick={() => save()}
  class={buttonVariants({ size: "sm" })}
>`;
    expect(inApp(source)).toEqual([]);
    expect(inApp(`<button onclick={() => save()}>{buttonVariants()}</button>`)).toHaveLength(1);
  });

  test("a hidden input is fine, a visible one isn't", () => {
    expect(inApp('<input type="hidden" name="id" value={id} />')).toEqual([]);
    expect(inApp('<input name="id" />')).toHaveLength(1);
  });
});

test("an exception needs a reason", () => {
  expect(inApp("<!-- ui-ignore: a vendor needs it -->\n<button>")).toEqual([]);
  expect(inApp("<!-- ui-ignore: -->\n<button>")).toHaveLength(1);
});

test("reports the line", () => {
  expect(inApp('<p>\n  <a class="bg-red-500">')).toMatchObject([{ line: 2 }]);
});
