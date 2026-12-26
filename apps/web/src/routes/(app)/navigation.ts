import ActivityIcon from "@lucide/svelte/icons/activity";
import AtSignIcon from "@lucide/svelte/icons/at-sign";
import BookOpenIcon from "@lucide/svelte/icons/book-open";
import CreditCardIcon from "@lucide/svelte/icons/credit-card";
import GlobeIcon from "@lucide/svelte/icons/globe";
import InboxIcon from "@lucide/svelte/icons/inbox";
import KeyIcon from "@lucide/svelte/icons/key-round";
import LifeBuoyIcon from "@lucide/svelte/icons/life-buoy";
import MailCheckIcon from "@lucide/svelte/icons/mail-check";
import PlugIcon from "@lucide/svelte/icons/plug";
import SendIcon from "@lucide/svelte/icons/send";
import SettingsIcon from "@lucide/svelte/icons/settings";
import ShieldIcon from "@lucide/svelte/icons/shield";
import UserIcon from "@lucide/svelte/icons/user";
import UserCogIcon from "@lucide/svelte/icons/user-cog";
import UsersIcon from "@lucide/svelte/icons/users";

export interface NavigationItem {
  title: string;
  href: string;
  icon: typeof InboxIcon;
  external?: boolean;
  /** Has no page yet: shown, but can't be opened. */
  soon?: boolean;
}

export interface NavigationGroup {
  /** Shown as a heading that opens and closes the group. */
  label?: string;
  /** Shown only to the operator. The API refuses everyone else. */
  operatorOnly?: boolean;
  items: NavigationItem[];
}

export const navigation: NavigationGroup[] = [
  {
    items: [
      { title: "Inbox", href: "/inbox", icon: InboxIcon },
      { title: "Identities", href: "/identities", icon: AtSignIcon },
      { title: "Sent", href: "/sent", icon: MailCheckIcon, soon: true },
    ],
  },
  {
    label: "Delivery",
    items: [
      { title: "Destinations", href: "/destinations", icon: SendIcon },
      { title: "Activity", href: "/activity", icon: ActivityIcon },
    ],
  },
];

/** Takes the place of `navigation` on every page under `settings`. */
export const settingsNavigation: NavigationGroup[] = [
  {
    items: [
      { title: "Domains", href: "/settings/domains", icon: GlobeIcon },
      { title: "Connected apps", href: "/settings/connected-apps", icon: PlugIcon },
      { title: "API keys", href: "/settings/api-keys", icon: KeyIcon },
      { title: "Members", href: "/settings/members", icon: UsersIcon, soon: true },
      { title: "Billing", href: "/settings/billing", icon: CreditCardIcon, soon: true },
    ],
  },
  {
    label: "Account",
    items: [
      { title: "Profile", href: "/settings/profile", icon: UserIcon },
      { title: "Security", href: "/settings/security", icon: ShieldIcon },
    ],
  },
  {
    label: "Operator",
    operatorOnly: true,
    items: [{ title: "Accounts", href: "/settings/accounts", icon: UserCogIcon }],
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
    href: "https://github.com/mohxmd/nymveil/tree/main/apps/docs/src/content/docs",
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
