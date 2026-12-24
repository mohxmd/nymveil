<script lang="ts">
  import LogOutIcon from "@lucide/svelte/icons/log-out";

  import * as Avatar from "@nymveil/ui/avatar";
  import * as DropdownMenu from "@nymveil/ui/dropdown-menu";
  import * as Sidebar from "@nymveil/ui/sidebar";

  import { settings } from "../navigation";

  let { user }: { user: { name: string; email: string } } = $props();

  const sidebar = Sidebar.useSidebar();
  let logoutForm: HTMLFormElement;
</script>

<form bind:this={logoutForm} method="POST" action="/logout" hidden></form>

<Sidebar.Menu>
  <Sidebar.MenuItem>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <Sidebar.MenuButton
            size="lg"
            class="group-data-[collapsible=icon]:p-2!"
            tooltipContent={user.name}
            {...props}
          >
            <Avatar.Root class="size-5">
              <Avatar.Fallback class="text-[10px]">
                {user.name.slice(0, 1).toUpperCase()}
              </Avatar.Fallback>
            </Avatar.Root>
            <div class="grid min-w-0 flex-1 leading-tight">
              <span class="truncate font-medium">{user.name}</span>
              <span class="truncate text-[11px] text-muted-foreground">{user.email}</span>
            </div>
          </Sidebar.MenuButton>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content
        side={sidebar.isMobile ? "top" : "right"}
        align="end"
        sideOffset={8}
        class="w-56"
      >
        <DropdownMenu.Item>
          {#snippet child({ props })}
            <a href="/settings/profile" {...props}>
              <settings.icon aria-hidden="true" />
              Account settings
            </a>
          {/snippet}
        </DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item variant="destructive" onSelect={() => logoutForm.requestSubmit()}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </Sidebar.MenuItem>
</Sidebar.Menu>
