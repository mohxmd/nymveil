<script lang="ts">
  import { Button, buttonVariants } from "@nymveil/ui/button";
  import * as Dialog from "@nymveil/ui/dialog";
  import { Input } from "@nymveil/ui/input";
  import { Label } from "@nymveil/ui/label";

  let open = $state(false);
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger class={buttonVariants({ variant: "outline" })}>Rename project</Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Rename project</Dialog.Title>
      <Dialog.Description>Links to the project keep working.</Dialog.Description>
    </Dialog.Header>
    <div class="grid gap-1.5">
      <Label for="dialog-name">Name</Label>
      <Input id="dialog-name" value="Website" />
    </div>
    <Dialog.Footer>
      <Dialog.Close class={buttonVariants({ variant: "ghost" })}>Cancel</Dialog.Close>
      <Button onclick={() => (open = false)}>Rename</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
