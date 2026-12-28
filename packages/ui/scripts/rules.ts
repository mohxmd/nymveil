export interface Violation {
  line: number;
  message: string;
}

interface ClassRule {
  pattern: RegExp;
  message: string;
}

const colorProperty =
  "(?:accent|bg|border(?:-[trblxyse])?|caret|decoration|divide|fill|from|inset-ring|outline|placeholder|ring|shadow|stroke|text|to|via)";
const palette =
  "(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\\d{2,3}";

// Matches a class whether or not it has variants in front, as in `dark:hover:bg-red-500`.
const utility = (body: string) => new RegExp(`(?<![\\w-])${body}(?![\\w-])`, "g");

const fixedColor = "Use a color token, such as bg-primary, instead of a fixed color.";

const classRules: ClassRule[] = [
  { pattern: utility(`${colorProperty}-(?:${palette}|white|black)`), message: fixedColor },
  { pattern: /(?<![a-z])(?:rgba?|hsla?|oklch|oklab)\(/gi, message: fixedColor },
  {
    pattern: /(?:\[[^\]\s"'`]*|(?<!href)[:=]\s*["'`]?)#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b/gi,
    message: fixedColor,
  },
  { pattern: utility("transition-all"), message: "Name the properties that change." },
  { pattern: utility("ring-(?:3|\\[3px\\])"), message: "Use ring-2." },
  { pattern: utility("ring-ring/50"), message: "Use ring-ring/60." },
  { pattern: utility("ring-foreground/10"), message: "Use border border-border/60." },
  { pattern: utility("shadow-md"), message: "Menus have a border instead of a shadow." },
  { pattern: utility("rounded-4xl"), message: "Use rounded-full." },
  { pattern: utility("bg-input/30"), message: "Use bg-secondary." },
  { pattern: utility("text-secondary-foreground"), message: "Use text-foreground." },
  {
    pattern: utility("(?:hover|focus|data-highlighted):bg-(?:muted|accent)"),
    message: "Use bg-interactive-hover.",
  },
];

const ignoreComment = /ui-ignore: \w/;

/** The opening tag that starts at `start`. A `>` inside quotes or braces doesn't end it. */
function openingTag(source: string, start: number): string {
  let depth = 0;
  let quote = "";
  for (let index = start; index < source.length; index++) {
    const char = source.charAt(index);
    if (quote) {
      if (char === quote) quote = "";
    } else if (char === '"' || char === "'" || char === "`") quote = char;
    else if (char === "{") depth++;
    else if (char === "}") depth--;
    else if (char === ">" && depth === 0) return source.slice(start, index + 1);
  }
  return source.slice(start);
}

/** Finds code that goes around the kit. Only the kit itself may build controls. */
export function findViolations(source: string, { inKit }: { inKit: boolean }): Violation[] {
  const lines = source.split("\n");
  const violations: Violation[] = [];

  function report(index: number, message: string) {
    const line = source.slice(0, index).split("\n").length;
    const ignored = [lines[line - 1], lines[line - 2]].some((text) =>
      ignoreComment.test(text ?? ""),
    );
    if (!ignored) violations.push({ line, message });
  }

  for (const { pattern, message } of classRules) {
    for (const match of source.matchAll(pattern)) report(match.index, `${match[0]}: ${message}`);
  }

  if (!inKit) {
    for (const match of source.matchAll(/<(button|dialog|input|select|textarea)\b/g)) {
      const tag = openingTag(source, match.index);
      const allowed = tag.includes("buttonVariants(") || /\stype="hidden"/.test(tag);
      if (!allowed) report(match.index, `${match[0]}>: Use the component from @nymveil/ui.`);
    }
    for (const match of source.matchAll(/(?:from|import)\s*\(?["'](?:bits-ui|formsnap)["']/g)) {
      report(match.index, "Import the component from @nymveil/ui instead.");
    }
  }

  return violations.sort((a, b) => a.line - b.line);
}
