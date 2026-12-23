<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";

  let { domainId }: { domainId: string } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger class={buttonVariants({ variant: "outline", size: "sm" })}>
    New record
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Get a new DNS record?</AlertDialog.Title>
      <AlertDialog.Description>
        The old record will stop working. If you already added it to your DNS, cancel and press
        Verify instead.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/newRecord"
      {@attach enhance(() => async ({ result, update }) => {
        open = false;
        if (result.type === "failure") toast.error(String(result.data?.message));
        else await update();
      })}
    >
      <input type="hidden" name="domainId" value={domainId} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit">Get new record</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
