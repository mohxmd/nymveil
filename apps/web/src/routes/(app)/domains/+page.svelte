<script lang="ts">
  import GlobeIcon from "@lucide/svelte/icons/globe";

  import * as Empty from "#lib/components/ui/empty/index.ts";

  import type { PageProps } from "./$types";

  import AddDomainForm from "./components/add-domain-form.svelte";
  import DomainItem from "./components/domain-item.svelte";

  let { data, form }: PageProps = $props();
</script>

<main class="mx-auto grid w-full max-w-3xl gap-6 p-4 md:p-8">
  <AddDomainForm data={data.form} />

  {#if data.domains.length > 0}
    <ul class="grid gap-3">
      {#each data.domains as domain (domain.id)}
        <DomainItem
          {domain}
          record={form?.record?.domainId === domain.id ? form.record : undefined}
        />
      {/each}
    </ul>
  {:else}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon"><GlobeIcon aria-hidden="true" /></Empty.Media>
        <Empty.Title>No domains yet</Empty.Title>
        <Empty.Description>Add a domain you own to create addresses on it.</Empty.Description>
      </Empty.Header>
    </Empty.Root>
  {/if}
</main>
