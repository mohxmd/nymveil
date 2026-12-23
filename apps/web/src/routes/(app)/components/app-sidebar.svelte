<script lang="ts">
  import VenetianMaskIcon from "@lucide/svelte/icons/venetian-mask";

  import { page } from "$app/state";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";

  import { navigation } from "../navigation";
  import UserMenu from "./user-menu.svelte";

  let { user }: { user: { name: string; email: string } } = $props();

  const sidebar = Sidebar.useSidebar();
  const isCurrent = (href: string) => page.url.pathname.startsWith(href);
</script>

<Sidebar.Root collapsible="icon">
  <Sidebar.Header>
    <Sidebar.Menu>
      <Sidebar.MenuItem>
        <Sidebar.MenuButton size="lg">
          {#snippet child({ props })}
            <a href="/inbox" {...props}>
              <div
                class="grid size-8 shrink-0 place-items-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground"
              >
                <VenetianMaskIcon aria-hidden="true" />
              </div>
              <span class="font-semibold">Nymveil</span>
            </a>
          {/snippet}
        </Sidebar.MenuButton>
      </Sidebar.MenuItem>
    </Sidebar.Menu>
  </Sidebar.Header>

  <Sidebar.Content>
    <Sidebar.Group>
      <Sidebar.GroupContent>
        <Sidebar.Menu>
          {#each navigation as { title, href, icon: Icon } (href)}
            <Sidebar.MenuItem>
              <Sidebar.MenuButton isActive={isCurrent(href)} tooltipContent={title}>
                {#snippet child({ props })}
                  <a
                    {href}
                    aria-current={isCurrent(href) ? "page" : undefined}
                    {...props}
                    onclick={() => sidebar.setOpenMobile(false)}
                  >
                    <Icon aria-hidden="true" />
                    <span>{title}</span>
                  </a>
                {/snippet}
              </Sidebar.MenuButton>
            </Sidebar.MenuItem>
          {/each}
        </Sidebar.Menu>
      </Sidebar.GroupContent>
    </Sidebar.Group>
  </Sidebar.Content>

  <Sidebar.Footer>
    <UserMenu {user} />
  </Sidebar.Footer>
  <Sidebar.Rail />
</Sidebar.Root>
