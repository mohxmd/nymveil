<script lang="ts">
  import SecretDialog from "#lib/components/secret-dialog.svelte";
  import * as Card from "@nymveil/ui/card";

  import type { PageProps } from "./$types";

  import CreateDestinationDialog from "./components/create-destination-dialog.svelte";
  import DestinationItem from "./components/destination-item.svelte";

  let { data }: PageProps = $props();

  // Shown once, right after a webhook is created or its secret replaced.
  let signingSecret = $state<string>();

  const showSecret = (secret: string) => (signingSecret = secret);
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Your destinations</Card.Title>
      <Card.Description>
        Get notified when mail arrives. Choose what each address uses under
        <a href="/identities" class="text-foreground underline underline-offset-4">Identities</a>.
      </Card.Description>
      <Card.Action>
        <CreateDestinationDialog data={data.form} onsecret={showSecret} />
      </Card.Action>
    </Card.Header>
    <Card.Content class="p-0">
      <ul class="divide-y divide-border/60">
        {#each data.destinations as destination (destination.id)}
          <DestinationItem {destination} onsecret={showSecret} />
        {/each}
      </ul>
    </Card.Content>
  </Card.Root>
</div>

<SecretDialog
  bind:secret={signingSecret}
  label="Secret"
  title="Copy your signing secret"
  description="Your server uses it to check that requests come from Nymveil. It's shown only once."
/>
