import { z } from "zod";

/** Hours until an identity expires, as form values. */
export const lifetimes = [
  { value: "never", label: "Never" },
  { value: "1", label: "In 1 hour" },
  { value: "24", label: "In 1 day" },
  { value: "168", label: "In 7 days" },
  { value: "720", label: "In 30 days" },
] as const;

const lifetime = z.enum(lifetimes.map(({ value }) => value)).default("never");

export const expirySchema = z.object({ lifetime });

/** How long an address can keep its mail. The API takes any whole hour up to 30 days. */
export const retentions = [
  { hours: 1, label: "1 hour" },
  { hours: 24, label: "1 day" },
  { hours: 168, label: "7 days" },
  { hours: 720, label: "30 days" },
];

export const retentionSchema = z.object({ hours: z.number().int().min(1).max(720) });

export const identitySchema = z.object({
  label: z.string().trim().min(1, "Enter a label.").max(120, "Use 120 characters or fewer."),
  domainId: z.string().min(1, "Choose a domain."),
  lifetime,
});

/** The moment a chosen lifetime ends, as the API takes it. */
export function lifetimeEnd(lifetime: z.infer<typeof expirySchema>["lifetime"]): string | null {
  if (lifetime === "never") return null;
  return new Date(Date.now() + Number(lifetime) * 60 * 60 * 1000).toISOString();
}
