<script lang="ts">
  import { buttonVariants } from "@nymveil/ui/button";
  import * as Sheet from "@nymveil/ui/sheet";
</script>

<Sheet.Root>
  <Sheet.Trigger class={buttonVariants({ variant: "outline" })}>Open order</Sheet.Trigger>
  <Sheet.Content>
    <Sheet.Header>
      <Sheet.Title>Order 1042</Sheet.Title>
      <Sheet.Description>Placed by Sara on Monday.</Sheet.Description>
    </Sheet.Header>
    <p class="px-5">Two notebooks and a pen.</p>
  </Sheet.Content>
</Sheet.Root>
