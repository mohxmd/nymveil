import AtSignIcon from "@lucide/svelte/icons/at-sign";
import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";
import SendIcon from "@lucide/svelte/icons/send";

export const navigation = [
  { title: "Inbox", href: "/inbox", icon: InboxIcon },
  { title: "Identities", href: "/identities", icon: AtSignIcon },
  { title: "Destinations", href: "/destinations", icon: SendIcon },
  { title: "Domains", href: "/domains", icon: GlobeIcon },
] as const;
