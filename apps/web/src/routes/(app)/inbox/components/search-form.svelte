<script lang="ts">
  import SearchIcon from "@lucide/svelte/icons/search";
  import XIcon from "@lucide/svelte/icons/x";

  import { page } from "$app/state";
  import { Button } from "#lib/components/ui/button/index.ts";
  import * as InputGroup from "#lib/components/ui/input-group/index.ts";

  import { inboxHref } from "../inbox-href";

  const search = $derived(page.url.searchParams.get("q"));
  // A GET form replaces the whole query string, so the other filters are sent along.
  const kept = $derived(
    ["identity", "unread"].map((name) => ({ name, value: page.url.searchParams.get(name) })),
  );
</script>

<form role="search" action={page.url.pathname} class="shrink-0 border-b p-3" data-sveltekit-reset="false">
  {#each kept as { name, value } (name)}
    {#if value}<input type="hidden" {name} {value} />{/if}
  {/each}
  <InputGroup.Root>
    <InputGroup.Addon><SearchIcon aria-hidden="true" /></InputGroup.Addon>
    <InputGroup.Input
      name="q"
      value={search ?? ""}
      maxlength={100}
      placeholder="Search"
      aria-label="Search messages"
      autocomplete="off"
      enterkeyhint="search"
    />
    {#if search}
      <InputGroup.Addon align="inline-end">
        <Button
          href={inboxHref(page.url, page.params.messageId, { q: null, cursor: null })}
          variant="ghost"
          size="icon-xs"
          aria-label="Clear search"
        >
          <XIcon />
        </Button>
      </InputGroup.Addon>
    {/if}
  </InputGroup.Root>
</form>
