import ActivityIcon from "@lucide/svelte/icons/activity";
import AtSignIcon from "@lucide/svelte/icons/at-sign";
import BookOpenIcon from "@lucide/svelte/icons/book-open";
import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";
import KeyIcon from "@lucide/svelte/icons/key-round";
import LifeBuoyIcon from "@lucide/svelte/icons/life-buoy";
import SendIcon from "@lucide/svelte/icons/send";
import SettingsIcon from "@lucide/svelte/icons/settings";

export interface NavigationItem {
  title: string;
  href: string;
  icon: typeof InboxIcon;
  external?: boolean;
}

export interface NavigationGroup {
  /** Shown as a heading that opens and closes the group. */
  label?: string;
  items: NavigationItem[];
}

export const navigation: NavigationGroup[] = [
  {
    items: [
      { title: "Inbox", href: "/inbox", icon: InboxIcon },
      { title: "Identities", href: "/identities", icon: AtSignIcon },
    ],
  },
  {
    label: "Delivery",
    items: [
      { title: "Destinations", href: "/destinations", icon: SendIcon },
      { title: "Activity", href: "/activity", icon: ActivityIcon },
    ],
  },
  {
    label: "Setup",
    items: [
      { title: "Domains", href: "/domains", icon: GlobeIcon },
      { title: "API keys", href: "/api-keys", icon: KeyIcon },
    ],
  },
];

export const settings: NavigationItem = {
  title: "Settings",
  href: "/settings",
  icon: SettingsIcon,
};

export const help: NavigationItem[] = [
  {
    title: "Docs",
    href: "https://github.com/mohxmd/nymveil/tree/main/docs",
    icon: BookOpenIcon,
    external: true,
  },
  {
    title: "Support",
    href: "https://github.com/mohxmd/nymveil/issues",
    icon: LifeBuoyIcon,
    external: true,
  },
];

/** Labels of the groups the user closed, joined with dots. */
export const CLOSED_GROUPS_COOKIE = "sidebar_closed_groups";
