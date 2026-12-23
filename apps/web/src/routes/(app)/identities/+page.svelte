<script lang="ts">
  import AtSignIcon from "@lucide/svelte/icons/at-sign";

  import { Button } from "#lib/components/ui/button/index.ts";
  import * as Empty from "#lib/components/ui/empty/index.ts";

  import type { PageProps } from "./$types";

  import CreateIdentityDialog from "./components/create-identity-dialog.svelte";
  import IdentityItem from "./components/identity-item.svelte";

  let { data }: PageProps = $props();

  const active = $derived(data.identities.filter((identity) => identity.status === "active"));
  const ended = $derived(data.identities.filter((identity) => identity.status !== "active"));
</script>

<main class="mx-auto grid w-full max-w-3xl gap-6 p-4 md:p-8">
  <div class="flex items-center justify-between gap-4">
    <p class="text-sm text-muted-foreground">Use a different address for every service.</p>
    {#if data.domains.length > 0}
      <CreateIdentityDialog data={data.form} domains={data.domains} />
    {:else}
      <Button href="/domains">Add a domain</Button>
    {/if}
  </div>

  {#if active.length > 0}
    <ul class="grid gap-3">
      {#each active as identity (identity.id)}
        <IdentityItem {identity} />
      {/each}
    </ul>
  {:else}
    <Empty.Root class="border">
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

  {#if ended.length > 0}
    <section class="grid gap-3">
      <h2 class="text-sm font-medium text-muted-foreground">No longer receiving mail</h2>
      <ul class="grid gap-3">
        {#each ended as identity (identity.id)}
          <IdentityItem {identity} />
        {/each}
      </ul>
    </section>
  {/if}
</main>
