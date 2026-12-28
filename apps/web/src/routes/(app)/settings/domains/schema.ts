import { z } from "zod";

export const connectSchema = z.object({
  domainId: z.string(),
  token: z.string(),
  replaceRule: z.stringbool().default(false),
});

export const domainSchema = z.object({
  hostname: z.string().trim().min(1, "Enter a domain.").max(253, "Use 253 characters or fewer."),
});
