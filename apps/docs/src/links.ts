import { PUBLIC_DASHBOARD_URL } from "astro:env/client";

export interface SiteLink {
  label: string;
  href: string;
}

export const repositoryUrl = "https://github.com/mohxmd/nymveil";
export const signInUrl = new URL("/login", PUBLIC_DASHBOARD_URL).href;
export const registerUrl = new URL("/register", PUBLIC_DASHBOARD_URL).href;

const guide = (name: string) => `${repositoryUrl}/blob/main/docs/${name}.md`;

export const agentGuideUrl = guide("mcp");
export const selfHostingGuideUrl = guide("self-hosting");

export const menuLinks: SiteLink[] = [
  { label: "Agents", href: agentGuideUrl },
  { label: "Webhooks", href: guide("webhooks") },
  { label: "Self-hosting", href: selfHostingGuideUrl },
];

export const footerSections: { title: string; links: SiteLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Create an account", href: registerUrl },
      { label: "Sign in", href: signInUrl },
      { label: "Roadmap", href: guide("roadmap") },
    ],
  },
  {
    title: "Guides",
    links: [
      { label: "Connect an agent", href: agentGuideUrl },
      { label: "Webhooks", href: guide("webhooks") },
      { label: "Self-hosting", href: selfHostingGuideUrl },
    ],
  },
  {
    title: "Open source",
    links: [
      { label: "GitHub", href: repositoryUrl },
      { label: "Report an issue", href: `${repositoryUrl}/issues` },
      { label: "Security", href: `${repositoryUrl}/blob/main/SECURITY.md` },
      { label: "License", href: `${repositoryUrl}/blob/main/LICENSE` },
    ],
  },
];
