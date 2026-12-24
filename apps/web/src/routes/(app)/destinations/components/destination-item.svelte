<script lang="ts">
  import type { Destination } from "#lib/api/types.ts";
  import ProviderIcon from "#lib/components/provider-icon.svelte";
  import SubmitSwitch from "#lib/components/submit-switch.svelte";

  import { providers } from "../schema";
  import DeleteDestinationDialog from "./delete-destination-dialog.svelte";
  import EditDestinationDialog from "./edit-destination-dialog.svelte";
  import NewSecretDialog from "./new-secret-dialog.svelte";
  import SendTestButton from "./send-test-button.svelte";

  let {
    destination,
    onsecret,
  }: { destination: Destination; onsecret: (secret: string) => void } = $props();

  const isInbox = $derived(destination.provider === "inbox");
  const description = $derived.by(() => {
    if (isInbox) {
      return destination.enabled ? "Keeps your mail in Nymveil" : "Off: new mail isn't kept here";
    }
    const name = providers.find(({ value }) => value === destination.provider)?.label;
    return destination.includeVerificationCode ? `${name} · includes codes` : name;
  });
</script>

<li class="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-4">
  <ProviderIcon provider={destination.provider} />
  <div class="grid min-w-0 flex-1 gap-0.5">
    <span class="font-medium break-words">{destination.label}</span>
    <span class="text-sm text-muted-foreground">{description}</span>
  </div>
  {#if !isInbox}
    <SendTestButton {destination} />
    <div class="flex">
      {#if destination.provider === "webhook"}
        <NewSecretDialog {destination} {onsecret} />
      {/if}
      <EditDestinationDialog {destination} />
      <DeleteDestinationDialog {destination} />
    </div>
  {/if}
  <SubmitSwitch action="?/toggle" checked={destination.enabled} label={destination.label}>
    <input type="hidden" name="id" value={destination.id} />
    <input type="hidden" name="enabled" value={!destination.enabled} />
  </SubmitSwitch>
</li>
