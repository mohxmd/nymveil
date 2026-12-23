<script lang="ts">
  import FlameIcon from "@lucide/svelte/icons/flame";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Identity } from "#lib/api/types.ts";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";

  let { identity }: { identity: Identity } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Torch ${identity.label}`}
  >
    <FlameIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Torch this address?</AlertDialog.Title>
      <AlertDialog.Description>
        <span class="font-mono break-all">{identity.address}</span> will stop receiving mail for good.
        You can't undo this or use the address again.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/torch"
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        await update();
        if (result.type === "success") toast.success(`${identity.label} was torched.`);
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <input type="hidden" name="id" value={identity.id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant="destructive">Torch</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
