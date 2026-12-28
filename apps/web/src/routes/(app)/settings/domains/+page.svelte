<script lang="ts">
  import GlobeIcon from "@lucide/svelte/icons/globe";

  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import AddDomainForm from "./components/add-domain-form.svelte";
  import DomainItem from "./components/domain-item.svelte";

  let { data, form }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Your domains</Card.Title>
      <Card.Description>
        Receive mail on a domain you own. It needs to use Cloudflare DNS.
      </Card.Description>
    </Card.Header>
    <Card.Content>
      <AddDomainForm data={data.form} />
    </Card.Content>
    <Card.Content class="p-0">
      {#if data.domains.length > 0}
        <ul class="divide-y divide-border/60">
          {#each data.domains as domain (domain.id)}
            <DomainItem
              {domain}
              origin={data.origin}
              isOperator={data.user.isOperator}
              record={form?.record?.domainId === domain.id ? form.record : undefined}
            />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><GlobeIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>No domains yet</Empty.Title>
            <Empty.Description>Add a domain you own to create addresses on it.</Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>
</div>
