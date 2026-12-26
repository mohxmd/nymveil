import type { SiteLink } from "./links.ts";

/**
 * Who runs the hosted service, put in place of these words in the legal pages. Those pages are
 * published once all three are filled in.
 */
const operator = {
  OPERATOR_NAME: "",
  OPERATOR_COUNTRY: "",
  OPERATOR_EMAIL: "",
};

export const legalPublished = import.meta.env.DEV || Object.values(operator).every(Boolean);

export const legalLinks: SiteLink[] = legalPublished
  ? [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ]
  : [];

export function withOperator(html: string): string {
  return Object.entries(operator).reduce(
    (text, [word, value]) => (value ? text.replaceAll(word, value) : text),
    html,
  );
}
