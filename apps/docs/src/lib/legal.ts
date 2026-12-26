import type { SiteLink } from "./links.ts";
import { operator } from "./placeholders.ts";

/** The legal pages are published once every detail about the operator is filled in. */
export const legalPublished = import.meta.env.DEV || Object.values(operator).every(Boolean);

export const legalLinks: SiteLink[] = legalPublished
  ? [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ]
  : [];
