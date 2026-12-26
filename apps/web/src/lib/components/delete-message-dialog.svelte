<script lang="ts">
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import * as AlertDialog from "@nymveil/ui/alert-dialog";
  import { buttonVariants } from "@nymveil/ui/button";

  let { description }: { description: string } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label="Delete message"
  >
    <TrashIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete this message?</AlertDialog.Title>
      <AlertDialog.Description>{description}</AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action={`?/delete&${page.url.searchParams}`}
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        await update();
        if (result.type === "redirect") toast.success("Message deleted.");
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant="destructive">Delete</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
