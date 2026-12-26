<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance, type SubmitFunction } from "$app/forms";
  import { refreshAll } from "$app/navigation";
  import type { Domain } from "#lib/api/types.ts";
  import CopyButton from "#lib/components/copy-button.svelte";
  import SecretDialog from "#lib/components/secret-dialog.svelte";
  import * as AlertDialog from "@nymveil/ui/alert-dialog";
  import { Button, buttonVariants } from "@nymveil/ui/button";

  let { domain, origin }: { domain: Domain; origin: string } = $props();

  const deployUrl =
    "https://deploy.workers.cloudflare.com/?url=https://github.com/mohxmd/nymveil/tree/main/apps/forwarder";

  let confirming = $state(false);
  let creating = $state(false);
  let replaced = $state(false);
  let key = $state<string>();

  const submit: SubmitFunction = () => {
    creating = true;
    replaced = domain.hasForwardingKey;
    return async ({ result }) => {
      creating = false;
      confirming = false;
      if (result.type === "success") {
        key = result.data?.forwardingKey;
        await refreshAll();
      } else {
        toast.error(
          String((result.type === "failure" && result.data?.message) || "Could not create the key."),
        );
      }
    };
  };
</script>

{#if domain.hasForwardingKey}
  <AlertDialog.Root bind:open={confirming}>
    <AlertDialog.Trigger class={buttonVariants({ variant: "outline", size: "sm" })}>
      Replace key
    </AlertDialog.Trigger>
    <AlertDialog.Content>
      <AlertDialog.Header>
        <AlertDialog.Title>Replace the key of {domain.hostname}?</AlertDialog.Title>
        <AlertDialog.Description>
          The old key stops working right away. Mail is delayed until you put the new key in your
          forwarder.
        </AlertDialog.Description>
      </AlertDialog.Header>
      <form method="POST" action="?/createKey" {@attach enhance(submit)}>
        <input type="hidden" name="domainId" value={domain.id} />
        <AlertDialog.Footer>
          <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
          <AlertDialog.Action type="submit" disabled={creating}>Replace key</AlertDialog.Action>
        </AlertDialog.Footer>
      </form>
    </AlertDialog.Content>
  </AlertDialog.Root>
{:else}
  <form method="POST" action="?/createKey" {@attach enhance(submit)}>
    <input type="hidden" name="domainId" value={domain.id} />
    <Button type="submit" size="sm" loading={creating}>Create key</Button>
  </form>
{/if}

<SecretDialog
  bind:secret={key}
  label="Key"
  title={`Forwarding key for ${domain.hostname}`}
  description="It works like a password and is shown only once. Keep this open until you have used it."
>
  <div class="grid gap-3 text-sm">
    {#if replaced}
      <p class="text-muted-foreground">
        If your forwarder is already deployed, open it in Cloudflare and change FORWARDING_KEY under
        Settings, Variables and Secrets.
      </p>
    {/if}
    <p class="text-muted-foreground">
      To deploy the forwarder, enter the key above and this address when Cloudflare asks. You also
      need a GitHub or GitLab account.
    </p>
    <div class="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{origin}</code>
      <CopyButton label="Address" value={origin} />
    </div>
    <Button href={deployUrl} target="_blank" rel="noreferrer" variant="outline">
      Deploy to Cloudflare
    </Button>
  </div>
</SecretDialog>
