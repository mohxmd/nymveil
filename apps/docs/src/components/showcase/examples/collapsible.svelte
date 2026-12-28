<script lang="ts">
  import { buttonVariants } from "@nymveil/ui/button";
  import * as Collapsible from "@nymveil/ui/collapsible";
</script>

<Collapsible.Root class="w-full max-w-sm">
  <Collapsible.Trigger class={buttonVariants({ variant: "outline", size: "sm" })}>
    Order details
  </Collapsible.Trigger>
  <Collapsible.Content class="mt-3 rounded-lg border p-4 text-sm text-muted-foreground">
    Two notebooks, sent on Monday.
  </Collapsible.Content>
</Collapsible.Root>
