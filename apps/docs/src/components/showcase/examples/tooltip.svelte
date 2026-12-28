<script lang="ts">
  import RefreshIcon from "@lucide/svelte/icons/refresh-cw";
  import { buttonVariants } from "@nymveil/ui/button";
  import * as Tooltip from "@nymveil/ui/tooltip";
</script>

<Tooltip.Provider>
  <Tooltip.Root>
    <Tooltip.Trigger
      class={buttonVariants({ variant: "outline", size: "icon" })}
      aria-label="Refresh"
    >
      <RefreshIcon />
    </Tooltip.Trigger>
    <Tooltip.Content>Refresh</Tooltip.Content>
  </Tooltip.Root>
</Tooltip.Provider>
