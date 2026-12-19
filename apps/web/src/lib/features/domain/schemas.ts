import { z } from "zod";

export const createDomainInputSchema = z.object({
  hostname: z.string().trim().min(1).max(253),
});

export const domainIdInputSchema = z.object({
  domainId: z.string().trim().min(1).max(128),
});

export const verifyDomainInputSchema = z.object({
  domainId: z.string().trim().min(1).max(128),
  verificationToken: z.string().trim().min(16).max(512),
});
