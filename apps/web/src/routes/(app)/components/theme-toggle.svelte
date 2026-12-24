<script lang="ts">
  import MoonIcon from "@lucide/svelte/icons/moon";
  import SunIcon from "@lucide/svelte/icons/sun";
  import { mode, resetMode, setMode, systemPrefersMode } from "mode-watcher";

  import * as Sidebar from "@nymveil/ui/sidebar";

  function toggle() {
    const next = mode.current === "dark" ? "light" : "dark";
    // Matching the system again means following it, so its changes keep applying.
    if (next === systemPrefersMode.current) resetMode();
    else setMode(next);
  }
</script>

<!-- The icons switch in CSS because the server doesn't know the theme. -->
<Sidebar.MenuButton
  class="size-8 justify-center px-0"
  aria-label="Switch between light and dark"
  tooltipContent="Theme"
  onclick={toggle}
>
  <SunIcon class="dark:hidden" aria-hidden="true" />
  <MoonIcon class="hidden dark:block" aria-hidden="true" />
</Sidebar.MenuButton>
