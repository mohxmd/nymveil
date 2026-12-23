import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";

export const navigation = [
  { title: "Inbox", href: "/inbox", icon: InboxIcon },
  { title: "Domains", href: "/domains", icon: GlobeIcon },
] as const;
