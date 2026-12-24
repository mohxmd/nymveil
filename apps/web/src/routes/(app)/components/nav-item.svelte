<script lang="ts">
  import { page } from "$app/state";
  import * as Sidebar from "@nymveil/ui/sidebar";

  import { settings, type NavigationItem } from "../navigation";

  let { item }: { item: NavigationItem } = $props();

  const sidebar = Sidebar.useSidebar();
  const current = $derived(page.url.pathname.startsWith(item.href));
</script>

<Sidebar.MenuItem>
  {#if item.soon}
    <!-- Not `disabled`, so the icon rail can still show its tooltip. -->
    <Sidebar.MenuButton
      aria-disabled="true"
      class="cursor-not-allowed hover:bg-transparent active:bg-transparent aria-disabled:pointer-events-auto"
      tooltipContent="{item.title} (soon)"
    >
      <item.icon aria-hidden="true" />
      <span class="flex-1">{item.title}</span>
      <span class="text-[11px]">Soon</span>
    </Sidebar.MenuButton>
  {:else}
    <Sidebar.MenuButton isActive={current} tooltipContent={item.title}>
      {#snippet child({ props })}
        <!-- On phones, Settings swaps the menu for its own, so the menu stays open. -->
        <a
          href={item.href}
          target={item.external ? "_blank" : undefined}
          rel={item.external ? "noopener" : undefined}
          aria-current={current ? "page" : undefined}
          {...props}
          onclick={() => sidebar.setOpenMobile(item === settings)}
        >
          <item.icon aria-hidden="true" />
          <span>{item.title}</span>
        </a>
      {/snippet}
    </Sidebar.MenuButton>
  {/if}
</Sidebar.MenuItem>
