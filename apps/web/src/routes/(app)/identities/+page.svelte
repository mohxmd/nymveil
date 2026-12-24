<script lang="ts">
  import AtSignIcon from "@lucide/svelte/icons/at-sign";

  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import CreateIdentityDialog from "./components/create-identity-dialog.svelte";
  import IdentityItem from "./components/identity-item.svelte";

  let { data }: PageProps = $props();

  const active = $derived(data.identities.filter((identity) => identity.status === "active"));
  const ended = $derived(data.identities.filter((identity) => identity.status !== "active"));
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Your addresses</Card.Title>
      <Card.Description>Use a different one for every service.</Card.Description>
      <Card.Action>
        {#if data.domains.length > 0}
          <CreateIdentityDialog data={data.form} domains={data.domains} />
        {:else}
          <Button href="/settings/domains" size="sm">Add a domain</Button>
        {/if}
      </Card.Action>
    </Card.Header>
    <Card.Content class="p-0">
      {#if active.length > 0}
        <ul class="divide-y divide-border/60">
          {#each active as identity (identity.id)}
            <IdentityItem {identity} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><AtSignIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>No active identities</Empty.Title>
            <Empty.Description>
              {data.domains.length > 0
                ? "Create an address for each service you sign up to."
                : "You need a verified domain before you can create an address."}
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>

  {#if ended.length > 0}
    <Card.Root>
      <Card.Header><Card.Title>No longer receiving mail</Card.Title></Card.Header>
      <Card.Content class="p-0">
        <ul class="divide-y divide-border/60">
          {#each ended as identity (identity.id)}
            <IdentityItem {identity} />
          {/each}
        </ul>
      </Card.Content>
    </Card.Root>
  {/if}
</div>
