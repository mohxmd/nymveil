<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";

  import CopyButton from "#lib/components/copy-button.svelte";
  import ProviderIcon from "#lib/components/provider-icon.svelte";
  import SubmitSwitch from "#lib/components/submit-switch.svelte";
  import * as Alert from "@nymveil/ui/alert";
  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";

  import type { PageProps } from "./$types";

  import ExpiryForm from "./components/expiry-form.svelte";
  import RetentionForm from "./components/retention-form.svelte";

  let { data }: PageProps = $props();

  const identity = $derived(data.identity);
  const receiving = $derived(data.destinations.some(({ selected, enabled }) => selected && enabled));
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <div class="flex items-start gap-3">
    <Button href="/identities" variant="ghost" size="icon-sm" aria-label="Back to identities">
      <ArrowLeftIcon />
    </Button>
    <div class="grid min-w-0 gap-1">
      <h2 class="text-sm font-semibold break-words">{identity.label}</h2>
      <div class="flex items-center gap-1">
        <span class="font-mono text-xs break-all text-muted-foreground">{identity.address}</span>
        <CopyButton label="Address" value={identity.address} />
      </div>
      {#if identity.createdByName}
        <p class="text-xs wrap-anywhere text-muted-foreground">Created by {identity.createdByName}</p>
      {/if}
    </div>
  </div>

  {#if identity.status === "torched"}
    <p class="text-sm text-muted-foreground">This address no longer receives mail.</p>
  {:else}
    <ExpiryForm data={data.expiryForm} {identity} />
  {/if}

  {#if identity.status === "active"}
    <RetentionForm data={data.retentionForm} current={identity.messageRetentionHours} />
    <Card.Root>
      <Card.Header>
        <Card.Title aria-level={3}>Where its mail goes</Card.Title>
        <Card.Action>
          <a href="/destinations" class="text-xs text-muted-foreground hover:text-foreground">
            Manage destinations
          </a>
        </Card.Action>
      </Card.Header>
      {#if !receiving}
        <Card.Content>
          <Alert.Root variant="destructive">
            <Alert.Description>
              Every destination is off, so mail to this address is discarded.
            </Alert.Description>
          </Alert.Root>
        </Card.Content>
      {/if}
      <Card.Content class="p-0">
        <ul class="divide-y divide-border/60">
          {#each data.destinations as destination (destination.id)}
            <li class="flex items-center gap-3 px-5 py-3">
              <ProviderIcon provider={destination.provider} />
              <div class="grid min-w-0 flex-1 gap-0.5">
                <span class="text-sm font-medium break-words">{destination.label}</span>
                {#if !destination.enabled}
                  <span class="text-xs text-muted-foreground">Turned off for all addresses</span>
                {/if}
              </div>
              <SubmitSwitch
                action="?/route"
                checked={destination.selected}
                label={destination.label}
              >
                <input type="hidden" name="destinationId" value={destination.id} />
                <input type="hidden" name="selected" value={!destination.selected} />
              </SubmitSwitch>
            </li>
          {/each}
        </ul>
      </Card.Content>
    </Card.Root>
  {/if}
</div>
