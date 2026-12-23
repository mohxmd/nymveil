<script lang="ts">
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { ApiKey } from "#lib/api/types.ts";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";

  let { apiKey }: { apiKey: ApiKey } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Revoke ${apiKey.name}`}
  >
    <TrashIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Revoke {apiKey.name}?</AlertDialog.Title>
      <AlertDialog.Description>
        Anything using this key loses access right away. Addresses it created stay in your account.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/revoke"
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        await update();
        if (result.type === "success") toast.success(`${apiKey.name} was revoked.`);
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <input type="hidden" name="id" value={apiKey.id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant="destructive">Revoke</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
