<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import VenetianMaskIcon from "@lucide/svelte/icons/venetian-mask";

  import { page } from "$app/state";
  import * as Sidebar from "@nymveil/ui/sidebar";
  import { SIDEBAR_COOKIE_MAX_AGE } from "@nymveil/ui/sidebar/constants";

  import {
    CLOSED_GROUPS_COOKIE,
    help,
    navigation,
    settings,
    settingsNavigation,
  } from "../navigation";
  import NavGroup from "./nav-group.svelte";
  import NavItem from "./nav-item.svelte";
  import ThemeToggle from "./theme-toggle.svelte";
  import UserMenu from "./user-menu.svelte";

  let {
    user,
    closedGroups,
  }: { user: { name: string; email: string; isOperator: boolean }; closedGroups: string[] } = $props();

  const inSettings = $derived(page.url.pathname.startsWith(settings.href));

  const groups = $derived(
    (inSettings ? settingsNavigation : navigation).filter(
      ({ operatorOnly }) => !operatorOnly || user.isOperator,
    ),
  );

  // Starts from the cookie, then follows the clicks.
  let closed = $derived(closedGroups);

  function setOpen(label: string, open: boolean) {
    closed = open ? closed.filter((item) => item !== label) : [...closed, label];
    document.cookie = `${CLOSED_GROUPS_COOKIE}=${closed.join(".")}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
  }
</script>

<Sidebar.Root collapsible="icon">
  <Sidebar.Header>
    {#if inSettings}
      <Sidebar.Menu class="flex-row items-center justify-between">
        <Sidebar.MenuItem>
          <Sidebar.MenuButton class="h-9" tooltipContent="Home">
            {#snippet child({ props })}
              <a href="/inbox" {...props}>
                <ArrowLeftIcon aria-hidden="true" />
                <span>Home</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
        <li class="px-2.5 text-sm font-semibold group-data-[collapsible=icon]:hidden">Settings</li>
      </Sidebar.Menu>
    {:else}
      <Sidebar.Menu>
        <Sidebar.MenuItem>
          <Sidebar.MenuButton
            class="h-9 bg-sidebar-accent/50 group-data-[collapsible=icon]:p-1.5!"
            tooltipContent="Nymveil"
          >
            {#snippet child({ props })}
              <a href="/inbox" {...props}>
                <div
                  class="grid size-6 shrink-0 place-items-center rounded-md bg-sidebar-primary text-sidebar-primary-foreground"
                >
                  <VenetianMaskIcon aria-hidden="true" />
                </div>
                <span class="font-semibold text-sidebar-foreground">Nymveil</span>
              </a>
            {/snippet}
          </Sidebar.MenuButton>
        </Sidebar.MenuItem>
      </Sidebar.Menu>
    {/if}
  </Sidebar.Header>

  <Sidebar.Content>
    {#each groups as { label, items } (label)}
      {#if label}
        <NavGroup {label} {items} bind:open={() => !closed.includes(label), (open) => setOpen(label, open)} />
      {:else}
        <Sidebar.Group>
          <Sidebar.Menu>
            {#each items as item (item.href)}
              <NavItem {item} />
            {/each}
          </Sidebar.Menu>
        </Sidebar.Group>
      {/if}
    {/each}
  </Sidebar.Content>

  {#if !inSettings}
    <Sidebar.Group class="py-2">
      <Sidebar.Separator class="mx-0 mb-2 group-data-[collapsible=icon]:hidden" />
      <Sidebar.Menu>
        <NavItem item={settings} />
      </Sidebar.Menu>
    </Sidebar.Group>
  {/if}

  <Sidebar.Footer class="gap-0 border-t border-sidebar-border/60">
    <Sidebar.Menu class="flex-row *:min-w-0 *:flex-1 group-data-[collapsible=icon]:flex-col">
      {#each help as item (item.href)}
        <NavItem {item} />
      {/each}
      <Sidebar.MenuItem class="flex-none!">
        <ThemeToggle />
      </Sidebar.MenuItem>
    </Sidebar.Menu>
    <UserMenu {user} />
  </Sidebar.Footer>
</Sidebar.Root>
