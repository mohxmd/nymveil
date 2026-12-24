<script lang="ts">
  import { page } from "$app/state";
  import * as Sidebar from "@nymveil/ui/sidebar";

  import type { NavigationItem } from "../navigation";

  let { item }: { item: NavigationItem } = $props();

  const sidebar = Sidebar.useSidebar();
  const current = $derived(page.url.pathname.startsWith(item.href));
</script>

<Sidebar.MenuItem>
  <Sidebar.MenuButton isActive={current} tooltipContent={item.title}>
    {#snippet child({ props })}
      <a
        href={item.href}
        target={item.external ? "_blank" : undefined}
        rel={item.external ? "noopener" : undefined}
        aria-current={current ? "page" : undefined}
        {...props}
        onclick={() => sidebar.setOpenMobile(false)}
      >
        <item.icon aria-hidden="true" />
        <span>{item.title}</span>
      </a>
    {/snippet}
  </Sidebar.MenuButton>
</Sidebar.MenuItem>
