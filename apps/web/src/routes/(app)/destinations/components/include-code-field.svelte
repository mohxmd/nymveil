<script lang="ts">
  import type { ComponentProps } from "svelte";

  import { Checkbox } from "@nymveil/ui/checkbox";

  let { checked = $bindable(false), ...props }: ComponentProps<typeof Checkbox> = $props();
</script>

<Checkbox
  {...props}
  bind:checked
  label="Include verification codes"
  description="Handy, but whoever can read this destination sees the code too."
/>
