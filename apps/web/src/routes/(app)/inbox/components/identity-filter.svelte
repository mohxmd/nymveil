<script lang="ts">
  import CheckIcon from "@lucide/svelte/icons/check";
  import FilterIcon from "@lucide/svelte/icons/list-filter";

  import { page } from "$app/state";
  import type { Identity } from "#lib/api/types.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as DropdownMenu from "#lib/components/ui/dropdown-menu/index.ts";

  import { inboxHref } from "../inbox-href";

  let { identities, selected }: { identities: Identity[]; selected: string | null } = $props();
</script>

{#snippet option(id: string | null, label: string)}
  <DropdownMenu.Item>
    {#snippet child({ props })}
      <a
        href={inboxHref(page.url, page.params.messageId, { identity: id, cursor: null })}
        aria-current={selected === id ? "true" : undefined}
        {...props}
      >
        <span class="min-w-0 flex-1 truncate">{label}</span>
        {#if selected === id}<CheckIcon aria-hidden="true" />{/if}
      </a>
    {/snippet}
  </DropdownMenu.Item>
{/snippet}

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    class={buttonVariants({ variant: selected ? "secondary" : "ghost", size: "icon-sm" })}
    aria-label="Filter by identity"
  >
    <FilterIcon />
  </DropdownMenu.Trigger>
  <DropdownMenu.Content align="end" class="w-56">
    {@render option(null, "All identities")}
    {#if identities.length > 0}
      <DropdownMenu.Separator />
    {/if}
    {#each identities as identity (identity.id)}
      {@render option(identity.id, identity.label)}
    {/each}
  </DropdownMenu.Content>
</DropdownMenu.Root>
