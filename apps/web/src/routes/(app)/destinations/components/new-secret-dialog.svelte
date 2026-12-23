<script lang="ts">
  import KeyIcon from "@lucide/svelte/icons/key-round";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Destination } from "#lib/api/types.ts";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";

  let {
    destination,
    onsecret,
  }: { destination: Destination; onsecret: (secret: string) => void } = $props();

  let open = $state(false);
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`New signing secret for ${destination.label}`}
  >
    <KeyIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Get a new signing secret?</AlertDialog.Title>
      <AlertDialog.Description>
        The current one stops working right away. Your server will reject requests until you update
        it.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/newSecret"
      {@attach enhance(() => async ({ result }) => {
        open = false;
        if (result.type === "success") onsecret(String(result.data?.signingSecret));
        else toast.error(String((result.type === "failure" && result.data?.message) || "Try again."));
      })}
    >
      <input type="hidden" name="id" value={destination.id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit">Get new secret</AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
