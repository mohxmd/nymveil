<script lang="ts">
  import type { ComponentProps } from "svelte";

  import { Checkbox } from "#lib/components/ui/checkbox/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";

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
