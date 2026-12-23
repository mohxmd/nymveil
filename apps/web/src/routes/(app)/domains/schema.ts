import { z } from "zod";

export const domainSchema = z.object({
  hostname: z.string().trim().min(1, "Enter a domain.").max(253, "Use 253 characters or fewer."),
});
