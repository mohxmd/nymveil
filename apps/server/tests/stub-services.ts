import type { AppDependencies } from "#app";

/** Placeholders for the modules a test does not exercise. */
export const stubServices = {
  identities: {},
  domains: {},
  destinations: {},
  deliveries: {},
} as Pick<AppDependencies, "identities" | "domains" | "destinations" | "deliveries">;
