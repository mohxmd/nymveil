<script lang="ts">
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Domain } from "#lib/api/types.ts";
  import * as AlertDialog from "@nymveil/ui/alert-dialog";
  import { Button, buttonVariants } from "@nymveil/ui/button";
  import { Input } from "@nymveil/ui/input";
  import { Label } from "@nymveil/ui/label";

  let { domain }: { domain: Domain } = $props();

  let open = $state(false);
  let removing = $state(false);
  let typed = $state("");

  // A domain that was never verified has nothing to lose.
  const mustType = $derived(domain.status !== "pending");
  const confirmed = $derived(!mustType || typed.trim().toLowerCase() === domain.hostname);
  const inputId = $derived(`remove-${domain.id}`);
</script>

<AlertDialog.Root bind:open onOpenChange={() => (typed = "")}>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Remove ${domain.hostname}`}
  >
    <TrashIcon />
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Remove {domain.hostname}?</AlertDialog.Title>
      <AlertDialog.Description>
        {#if mustType}
          This deletes all its addresses and their mail for good. Afterwards, turn off its email rule
          in Cloudflare.
        {:else}
          You can add it again later.
        {/if}
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/remove"
      class="grid gap-4"
      {@attach enhance(({ cancel }) => {
        if (!confirmed) return cancel();
        removing = true;
        return async ({ result, update }) => {
          removing = false;
          if (result.type === "failure") {
            toast.error(String(result.data?.message));
            return;
          }
          open = false;
          await update();
          if (result.type === "success") toast.success(`${domain.hostname} was removed.`);
        };
      })}
    >
      <input type="hidden" name="domainId" value={domain.id} />
      {#if mustType}
        <div class="grid gap-2">
          <Label for={inputId}>Type {domain.hostname} to confirm</Label>
          <Input
            id={inputId}
            autocomplete="off"
            autocapitalize="none"
            spellcheck={false}
            bind:value={typed}
          />
        </div>
      {/if}
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <Button type="submit" variant="destructive" loading={removing} disabled={!confirmed}>
          Remove domain
        </Button>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
