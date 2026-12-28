import { PUBLIC_DASHBOARD_URL } from "astro:env/client";

export interface SiteLink {
  label: string;
  href: string;
}

export const siteDescription =
  "Email addresses for you and your AI agents. Give every service its own address, read the mail in one inbox, and turn any address off.";

export const repositoryUrl = "https://github.com/mohxmd/nymveil";
export const xUrl = "https://x.com/mohxmd";
/** Discord has no public profile address to link to. */
export const discordName = "mohxmd";
export const signInUrl = new URL("/login", PUBLIC_DASHBOARD_URL).href;
export const registerUrl = new URL("/register", PUBLIC_DASHBOARD_URL).href;

export const agentGuideUrl = "/docs/connect-an-agent";
export const selfHostingGuideUrl = "/docs/self-hosting";

export const menuLinks: SiteLink[] = [
  { label: "Docs", href: "/docs" },
  { label: "Agents", href: agentGuideUrl },
  { label: "API", href: "/docs/api" },
  { label: "Self-hosting", href: selfHostingGuideUrl },
];

export const footerSections: { title: string; links: SiteLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Create an account", href: registerUrl },
      { label: "Sign in", href: signInUrl },
      { label: "Roadmap", href: `${repositoryUrl}/blob/main/docs/roadmap.md` },
    ],
  },
  {
    title: "Guides",
    links: [
      { label: "Get started", href: "/docs" },
      { label: "Connect an agent", href: agentGuideUrl },
      { label: "Webhooks", href: "/docs/webhooks" },
      { label: "Self-hosting", href: selfHostingGuideUrl },
    ],
  },
  {
    title: "Open source",
    links: [
      { label: "GitHub", href: repositoryUrl },
      { label: "UI components", href: "/ui" },
      { label: "Report an issue", href: `${repositoryUrl}/issues` },
      { label: "Security", href: `${repositoryUrl}/blob/main/SECURITY.md` },
      { label: "License", href: `${repositoryUrl}/blob/main/LICENSE` },
    ],
  },
];
