<script lang="ts">
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";

  import * as Collapsible from "@nymveil/ui/collapsible";
  import * as Sidebar from "@nymveil/ui/sidebar";

  import type { NavigationItem } from "../navigation";
  import NavItem from "./nav-item.svelte";

  let {
    label,
    items,
    open = $bindable(),
  }: { label: string; items: NavigationItem[]; open: boolean } = $props();

  const sidebar = Sidebar.useSidebar();
  // The icon rail has no headings to open a group with, so it always shows every item.
  const iconsOnly = $derived(sidebar.state === "collapsed" && !sidebar.isMobile);
</script>

<Collapsible.Root bind:open={() => open || iconsOnly, (value) => (open = value)}>
  <Sidebar.Group>
    {#if iconsOnly}
      <Sidebar.Separator class="mx-auto my-1.5 w-5!" />
    {:else}
      <Sidebar.GroupLabel>
        {#snippet child({ props })}
          <Collapsible.Trigger {...props}>
            {label}
            <span class="h-px flex-1 bg-sidebar-border/60"></span>
            <ChevronDownIcon
              class="transition-transform duration-200 group-data-[state=closed]/group-label:-rotate-90 motion-reduce:transition-none"
              aria-hidden="true"
            />
          </Collapsible.Trigger>
        {/snippet}
      </Sidebar.GroupLabel>
    {/if}
    <Collapsible.Content>
      <Sidebar.Menu>
        {#each items as item (item.href)}
          <NavItem {item} />
        {/each}
      </Sidebar.Menu>
    </Collapsible.Content>
  </Sidebar.Group>
</Collapsible.Root>
