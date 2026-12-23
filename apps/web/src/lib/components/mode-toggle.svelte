<script lang="ts">
  import MoonIcon from "@lucide/svelte/icons/moon";
  import SunIcon from "@lucide/svelte/icons/sun";
  import { resetMode, setMode, userPrefersMode } from "mode-watcher";

  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";

  function selectMode(value: string) {
    if (value === "light" || value === "dark") setMode(value);
    else resetMode();
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger class={buttonVariants({ variant: "ghost", size: "icon" })}>
    <SunIcon class="dark:hidden" aria-hidden="true" />
    <MoonIcon class="hidden dark:block" aria-hidden="true" />
    <span class="sr-only">Change theme</span>
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end">
    <DropdownMenu.RadioGroup bind:value={() => userPrefersMode.current, selectMode}>
      <DropdownMenu.RadioItem value="light">Light</DropdownMenu.RadioItem>
      <DropdownMenu.RadioItem value="dark">Dark</DropdownMenu.RadioItem>
      <DropdownMenu.RadioItem value="system">System</DropdownMenu.RadioItem>
    </DropdownMenu.RadioGroup>
  </DropdownMenu.Content>
</DropdownMenu.Root>
