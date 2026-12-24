<script lang="ts">
  import type { ComponentProps } from "svelte";

  import { Checkbox } from "@nymveil/ui/checkbox";
  import * as Form from "@nymveil/ui/form";

  let { checked = $bindable(false), ...props }: ComponentProps<typeof Checkbox> = $props();
</script>

<div class="flex items-start gap-3">
  <Checkbox {...props} bind:checked />
  <div class="grid gap-1">
    <Form.Label>Include verification codes</Form.Label>
    <p class="text-sm text-muted-foreground">
      Handy, but whoever can read this destination sees the code too.
    </p>
  </div>
</div>
