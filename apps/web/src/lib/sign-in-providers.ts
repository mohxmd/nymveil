import type { SignInProvider } from "#lib/api/types.ts";

export const providerNames: Record<SignInProvider, string> = {
  github: "GitHub",
  discord: "Discord",
};
