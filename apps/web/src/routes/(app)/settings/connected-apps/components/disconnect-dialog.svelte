<script lang="ts">
  import UnplugIcon from "@lucide/svelte/icons/unplug";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import * as AlertDialog from "@nymveil/ui/alert-dialog";
  import { buttonVariants } from "@nymveil/ui/button";

  let { id, name }: { id: string; name: string } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Disconnect ${name}`}
  >
    <UnplugIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Disconnect {name}?</AlertDialog.Title>
      <AlertDialog.Description>
        It loses access right away. Addresses it created stay in your account.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/disconnect"
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        await update();
        if (result.type === "success") toast.success(`${name} was disconnected.`);
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <input type="hidden" name="id" value={id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant="destructive">Disconnect</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
