import { z } from "zod";

export const scopes = [
  {
    value: "own",
    label: "Only its own addresses",
    description: "It sees only the addresses it creates and their mail. Best for agents.",
  },
  {
    value: "all",
    label: "Full access",
    description: "It can do everything you can, including read all your mail, except manage keys.",
  },
] as const;

/** Days until a key expires, as form values. */
export const lifetimes = [
  { value: "never", label: "Never" },
  { value: "30", label: "In 30 days" },
  { value: "90", label: "In 90 days" },
  { value: "365", label: "In 1 year" },
] as const;

export const apiKeySchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(120, "Use 120 characters or fewer."),
  scope: z.enum(scopes.map(({ value }) => value)).default("own"),
  lifetime: z.enum(lifetimes.map(({ value }) => value)).default("never"),
});
