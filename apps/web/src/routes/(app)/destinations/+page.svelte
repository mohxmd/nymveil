<script lang="ts">
  import SecretDialog from "#lib/components/secret-dialog.svelte";

  import type { PageProps } from "./$types";

  import CreateDestinationDialog from "./components/create-destination-dialog.svelte";
  import DestinationItem from "./components/destination-item.svelte";

  let { data }: PageProps = $props();

  // Shown once, right after a webhook is created or its secret replaced.
  let signingSecret = $state<string>();

  const showSecret = (secret: string) => (signingSecret = secret);
</script>

<div class="mx-auto grid w-full max-w-3xl gap-6 p-4 md:p-8">
  <div class="flex items-center justify-between gap-4">
    <p class="text-sm text-muted-foreground">
      Get notified when mail arrives. Choose what each address uses under
      <a href="/identities" class="text-foreground underline underline-offset-4">Identities</a>.
    </p>
    <CreateDestinationDialog data={data.form} onsecret={showSecret} />
  </div>

  <ul class="grid gap-3">
    {#each data.destinations as destination (destination.id)}
      <DestinationItem {destination} onsecret={showSecret} />
    {/each}
  </ul>
</div>

<SecretDialog
  bind:secret={signingSecret}
  label="Secret"
  title="Copy your signing secret"
  description="Your server uses it to check that requests come from Nymveil. It's shown only once."
/>
