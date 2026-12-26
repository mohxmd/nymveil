import type { SiteLink } from "./links.ts";
import { operator } from "./placeholders.ts";

export const legalPublished = import.meta.env.DEV || Object.values(operator).every(Boolean);

export const legalLinks: SiteLink[] = legalPublished
  ? [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
    ]
  : [];
