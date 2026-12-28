<script lang="ts">
  import { Button, buttonVariants } from "@nymveil/ui/button";
  import { Input } from "@nymveil/ui/input";
  import * as Popover from "@nymveil/ui/popover";

  let open = $state(false);
</script>

<Popover.Root bind:open>
  <Popover.Trigger class={buttonVariants({ variant: "outline" })}>Rename</Popover.Trigger>
  <Popover.Content>
    <Popover.Header>
      <Popover.Title>Rename the project</Popover.Title>
      <Popover.Description>Everyone in the project sees the new name.</Popover.Description>
    </Popover.Header>
    <Input aria-label="Name" value="Bookshop" />
    <Button size="sm" onclick={() => (open = false)}>Save</Button>
  </Popover.Content>
</Popover.Root>
