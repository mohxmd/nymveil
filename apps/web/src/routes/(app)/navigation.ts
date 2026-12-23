import AtSignIcon from "@lucide/svelte/icons/at-sign";
import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";

export const navigation = [
  { title: "Inbox", href: "/inbox", icon: InboxIcon },
  { title: "Identities", href: "/identities", icon: AtSignIcon },
  { title: "Domains", href: "/domains", icon: GlobeIcon },
] as const;
