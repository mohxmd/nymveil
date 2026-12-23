<script lang="ts">
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Destination } from "#lib/api/types.ts";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";

  let { destination }: { destination: Destination } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Delete ${destination.label}`}
  >
    <TrashIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete {destination.label}?</AlertDialog.Title>
      <AlertDialog.Description>
        Your addresses stop using it. An address with no other destination will discard its mail.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/delete"
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        await update();
        if (result.type === "success") toast.success(`${destination.label} was deleted.`);
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <input type="hidden" name="id" value={destination.id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant="destructive">Delete</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
