/**
 * Finds the one-time code and verification links in a message, so humans see them at a
 * glance and agents can finish sign-ups. Heuristic by nature: it prefers returning
 * nothing over returning an order number.
 */

export interface VerificationInput {
  subject?: string | null;
  text?: string | null;
  html?: string | null;
}

export interface VerificationDetails {
  /** The code with spaces and hyphens removed, or `null` when none is clear. */
  code: string | null;
  /** HTTPS links that look like verify, confirm, magic-login, or reset links. Best first. */
  links: string[];
}

const MAX_LINKS = 3;
const KEYWORD_WINDOW = 48;
const NEGATIVE_WINDOW = 24;

const CODE_CANDIDATE =
  /\b(\d{3,4}[ -]\d{3,4}|\d{4,8}|(?=[A-Z0-9]*\d)(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,8})\b/g;
const CODE_KEYWORD =
  /\b(code|otp|passcode|pin|one[- ]time|verification|verify|confirm(ation)?|security|log ?in|sign[- ]?in|2fa|two[- ]factor|token|authenticat(e|ion))\b/i;
// Numbers next to these are references, not codes.
const NOT_A_CODE =
  /\b(order|invoice|receipt|ref(erence)?|account|acct|phone|tel|fax|zip|postal|tracking|ticket|case|id)\b[^\n]*$/i;
const CURRENCY_OR_SYMBOL_BEFORE = /[$€£¥₹#+:/.]$/;
const UNIT_OR_DECIMAL_AFTER = /^([%:/]|[.,]\d)/;
const YEAR = /^(19|20)\d{2}$/;

const URL_PATTERN = /https:\/\/[^\s"'<>()]+/gi;
const HREF_PATTERN = /href\s*=\s*["'](https:\/\/[^"']+)["']/gi;
const LINK_KEYWORD =
  /(verif|confirm|activat|magic|log-?in|sign-?in|auth|token|reset|validat|invite|otp)/i;
const LINK_EXCLUDED = /(unsubscribe|optout|opt-out|preferences|privacy|terms)/i;

function decodeBasicEntities(value: string): string {
  return value.replaceAll("&amp;", "&").replaceAll("&nbsp;", " ");
}

// Readable text only, for matching; never used as sanitized output.
function htmlToText(html: string): string {
  return decodeBasicEntities(
    html.replace(/<(head|style|script)\b[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]*>/g, " "),
  );
}

function scoreCode(source: string, start: number, match: string): number | null {
  const before = source.slice(Math.max(0, start - KEYWORD_WINDOW), start);
  const after = source.slice(start + match.length, start + match.length + KEYWORD_WINDOW);

  if (CURRENCY_OR_SYMBOL_BEFORE.test(before.trimEnd()) && /\S$/.test(before)) return null;
  if (UNIT_OR_DECIMAL_AFTER.test(after)) return null;
  if (NOT_A_CODE.test(before.slice(-NEGATIVE_WINDOW))) return null;

  const keywordNear = CODE_KEYWORD.test(before) || CODE_KEYWORD.test(after.split("\n")[0] ?? "");
  if (!keywordNear) return null;

  const normalized = match.replace(/[ -]/g, "");
  let score = 3;
  if (/^\d{6}$/.test(normalized)) score += 1;
  if (YEAR.test(normalized)) score -= 2;

  const lineStart = source.lastIndexOf("\n", start - 1) + 1;
  const lineEnd = source.indexOf("\n", start);
  const line = source.slice(lineStart, lineEnd === -1 ? undefined : lineEnd).trim();
  if (line === match) score += 1;

  return score;
}

export function extractVerificationCode(sources: readonly string[]): string | null {
  let best: { code: string; score: number } | null = null;

  for (const source of sources) {
    for (const match of source.matchAll(CODE_CANDIDATE)) {
      const score = scoreCode(source, match.index, match[0]);
      if (score !== null && score > 0 && (!best || score > best.score)) {
        best = { code: match[0].replace(/[ -]/g, ""), score };
      }
    }
  }

  return best?.code ?? null;
}

export function extractVerificationLinks(text: string, html: string): string[] {
  const candidates = [
    ...Array.from(html.matchAll(HREF_PATTERN), (match) => decodeBasicEntities(match[1] ?? "")),
    ...Array.from(text.matchAll(URL_PATTERN), (match) => match[0].replace(/[.,;:!?]+$/, "")),
  ];

  const links: string[] = [];
  for (const link of candidates) {
    if (links.length === MAX_LINKS) break;
    if (LINK_KEYWORD.test(link) && !LINK_EXCLUDED.test(link) && !links.includes(link)) {
      links.push(link);
    }
  }
  return links;
}

export function extractVerificationDetails(input: VerificationInput): VerificationDetails {
  const html = input.html ?? "";
  const text = input.text ?? (html ? htmlToText(html) : "");
  const sources = [input.subject ?? "", text].filter(Boolean);

  return {
    code: extractVerificationCode(sources),
    links: extractVerificationLinks(text, html),
  };
}
