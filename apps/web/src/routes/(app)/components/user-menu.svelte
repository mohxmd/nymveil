<script lang="ts">
  import ChevronsUpDownIcon from "@lucide/svelte/icons/chevrons-up-down";
  import LogOutIcon from "@lucide/svelte/icons/log-out";
  import MonitorIcon from "@lucide/svelte/icons/monitor";
  import MoonIcon from "@lucide/svelte/icons/moon";
  import SunIcon from "@lucide/svelte/icons/sun";
  import { DropdownMenu as DropdownMenuPrimitive } from "bits-ui";
  import { resetMode, setMode, userPrefersMode } from "mode-watcher";

  import * as Avatar from "#lib/components/ui/avatar/index.ts";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";

  import { settings } from "../navigation";

  let { user }: { user: { name: string; email: string } } = $props();

  const sidebar = Sidebar.useSidebar();
  let logoutForm: HTMLFormElement;

  const themes = [
    { value: "light", label: "Light", icon: SunIcon },
    { value: "dark", label: "Dark", icon: MoonIcon },
    { value: "system", label: "System", icon: MonitorIcon },
  ];

  function selectMode(value: string) {
    if (value === "light" || value === "dark") setMode(value);
    else resetMode();
  }
</script>

<form bind:this={logoutForm} method="POST" action="/logout" hidden></form>

<Sidebar.Menu>
  <Sidebar.MenuItem>
    <DropdownMenu.Root>
      <DropdownMenu.Trigger>
        {#snippet child({ props })}
          <Sidebar.MenuButton size="lg" {...props}>
            <Avatar.Root class="size-8 rounded-lg">
              <Avatar.Fallback class="rounded-lg">
                {user.name.slice(0, 1).toUpperCase()}
              </Avatar.Fallback>
            </Avatar.Root>
            <div class="grid flex-1 text-left leading-tight">
              <span class="truncate text-sm font-medium">{user.name}</span>
              <span class="truncate text-xs text-muted-foreground">{user.email}</span>
            </div>
            <ChevronsUpDownIcon class="ml-auto" aria-hidden="true" />
          </Sidebar.MenuButton>
        {/snippet}
      </DropdownMenu.Trigger>
      <DropdownMenu.Content side={sidebar.isMobile ? "top" : "right"} align="end" class="w-48">
        <div class="flex items-center justify-between py-1 pr-1 pl-1.5 text-sm">
          Theme
          <DropdownMenu.RadioGroup
            aria-label="Theme"
            class="flex rounded-full bg-muted p-0.5"
            bind:value={() => userPrefersMode.current, selectMode}
          >
            {#each themes as { value, label, icon: Icon } (value)}
              <DropdownMenuPrimitive.RadioItem
                {value}
                aria-label={label}
                title={label}
                closeOnSelect={false}
                class="grid size-7 place-items-center rounded-full text-muted-foreground outline-hidden data-highlighted:text-foreground data-highlighted:ring-2 data-highlighted:ring-ring/50 data-[state=checked]:bg-background data-[state=checked]:text-foreground data-[state=checked]:shadow-sm"
              >
                <Icon class="size-4" aria-hidden="true" />
              </DropdownMenuPrimitive.RadioItem>
            {/each}
          </DropdownMenu.RadioGroup>
        </div>
        <DropdownMenu.Separator />
        <DropdownMenu.Item>
          {#snippet child({ props })}
            <a href={settings.href} {...props}>
              <settings.icon aria-hidden="true" />
              {settings.title}
            </a>
          {/snippet}
        </DropdownMenu.Item>
        <DropdownMenu.Item onSelect={() => logoutForm.requestSubmit()}>
          <LogOutIcon aria-hidden="true" />
          Sign out
        </DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  </Sidebar.MenuItem>
</Sidebar.Menu>
