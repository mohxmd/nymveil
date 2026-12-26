import { z } from "zod";

/** Hours until an identity expires, as form values. */
export const lifetimes = [
  { value: "never", label: "Never" },
  { value: "1", label: "In 1 hour" },
  { value: "24", label: "In 1 day" },
  { value: "168", label: "In 7 days" },
  { value: "720", label: "In 30 days" },
  { value: "date", label: "On a date" },
] as const;

const lifetime = z.enum(lifetimes.map(({ value }) => value)).default("never");

const expiryFields = {
  lifetime,
  /** The last day it receives mail, when the lifetime is "date". */
  expiresOn: z.string().default(""),
};

const endOfDay = (date: string) => new Date(`${date}T23:59:59.999Z`);

function checkExpiry(expiry: Expiry, ctx: z.RefinementCtx) {
  if (expiry.lifetime !== "date" || endOfDay(expiry.expiresOn) > new Date()) return;
  ctx.addIssue({ code: "custom", path: ["expiresOn"], message: "Choose today or a later date." });
}

type Expiry = z.infer<z.ZodObject<typeof expiryFields>>;

export const expirySchema = z.object(expiryFields).superRefine(checkExpiry);

/** How long an address can keep its mail. The API takes any whole hour up to 30 days. */
export const retentions = [
  { hours: 1, label: "1 hour" },
  { hours: 24, label: "1 day" },
  { hours: 168, label: "7 days" },
  { hours: 720, label: "30 days" },
];

export const retentionSchema = z.object({ hours: z.number().int().min(1).max(720) });

export const identitySchema = z
  .object({
    label: z.string().trim().min(1, "Enter a label.").max(120, "Use 120 characters or fewer."),
    name: z
      .string()
      .trim()
      .toLowerCase()
      .max(64, "Use 64 characters or fewer.")
      .regex(
        /^([a-z0-9]+([._-][a-z0-9]+)*)?$/,
        "Use letters and numbers, with single dots, hyphens or underscores between them.",
      ),
    domainId: z.string().min(1, "Choose a domain."),
    ...expiryFields,
  })
  .superRefine(checkExpiry);

/** The moment a chosen lifetime ends, as the API takes it. */
export function lifetimeEnd({ lifetime, expiresOn }: Expiry): string | null {
  if (lifetime === "never") return null;
  if (lifetime === "date") return endOfDay(expiresOn).toISOString();
  return new Date(Date.now() + Number(lifetime) * 60 * 60 * 1000).toISOString();
}
