import { z } from "zod";

export const createIdentityInputSchema = z.object({
  domainId: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(120),
});

export const updateIdentityInputSchema = z.object({
  id: z.string().trim().min(1).max(128),
  label: z.string().trim().min(1).max(120),
});

export const identityIdInputSchema = z.object({
  id: z.string().trim().min(1).max(128),
});

export const destinationToggleInputSchema = z.object({
  id: z.string().trim().min(1).max(128),
  enabled: z.boolean(),
});

export const identityRouteInputSchema = z.object({
  identityId: z.string().trim().min(1).max(128),
  destinationId: z.string().trim().min(1).max(128),
  selected: z.boolean(),
});
