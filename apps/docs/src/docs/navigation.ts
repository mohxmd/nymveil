import CodeIcon from "@lucide/svelte/icons/code-xml";
import MailIcon from "@lucide/svelte/icons/mail";
import RocketIcon from "@lucide/svelte/icons/rocket";
import ServerIcon from "@lucide/svelte/icons/server";
export interface DocsSection {
  title: string;
  icon: typeof MailIcon;
  /** File names in `src/content/docs`, in reading order. */
  pages: string[];
}

export const docsSections: DocsSection[] = [
  { title: "Start here", icon: RocketIcon, pages: ["index", "connect-an-agent"] },
  { title: "Using Nymveil", icon: MailIcon, pages: ["addresses", "domains", "notifications"] },
  { title: "Developers", icon: CodeIcon, pages: ["api", "webhooks"] },
  { title: "Hosting and security", icon: ServerIcon, pages: ["self-hosting", "security"] },
];
