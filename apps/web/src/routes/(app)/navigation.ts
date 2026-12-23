import ActivityIcon from "@lucide/svelte/icons/activity";
import AtSignIcon from "@lucide/svelte/icons/at-sign";
import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";
import KeyIcon from "@lucide/svelte/icons/key-round";
import SendIcon from "@lucide/svelte/icons/send";
import SettingsIcon from "@lucide/svelte/icons/settings";

export const navigation = [
  { title: "Inbox", href: "/inbox", icon: InboxIcon },
  { title: "Identities", href: "/identities", icon: AtSignIcon },
  { title: "Destinations", href: "/destinations", icon: SendIcon },
  { title: "Activity", href: "/activity", icon: ActivityIcon },
  { title: "Domains", href: "/domains", icon: GlobeIcon },
  { title: "API keys", href: "/api-keys", icon: KeyIcon },
] as const;

/** Linked from the user menu instead of the sidebar list. */
export const settings = { title: "Settings", href: "/settings", icon: SettingsIcon } as const;
