<script lang="ts">
  import * as Command from "@nymveil/ui/command";
  import * as Dialog from "@nymveil/ui/dialog";
  import MiniSearch from "minisearch";

  import type { SearchEntry } from "#lib/docs/search-index.ts";

  let { open = $bindable(false) }: { open?: boolean } = $props();

  let query = $state("");
  let index = $state.raw<MiniSearch<SearchEntry>>();
  let failed = $state(false);

  const results = $derived(
    query.trim() && index ? index.search(query).slice(0, 8) : [],
  );

  async function load() {
    failed = false;
    try {
      const response = await fetch("/docs/search.json");
      if (!response.ok) throw new Error(response.statusText);

      const loaded = new MiniSearch<SearchEntry>({
        fields: ["page", "heading", "text"],
        storeFields: ["page", "heading", "text"],
        searchOptions: {
          boost: { page: 4, heading: 3 },
          combineWith: "AND",
          fuzzy: 0.2,
          prefix: true,
        },
      });
      loaded.addAll(await response.json());
      index = loaded;
    } catch {
      failed = true;
    }
  }

  function excerpt(text: string) {
    const word = query.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
    const start = Math.max(0, text.toLowerCase().indexOf(word) - 30);
    return (start > 0 ? "…" : "") + text.slice(start, start + 120);
  }

  void load();
</script>

<Dialog.Root bind:open>
  <Dialog.Content
    showCloseButton={false}
    class="top-[12vh] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl"
  >
    <Dialog.Title class="sr-only">Search the docs</Dialog.Title>
    <Command.Root shouldFilter={false} loop>
      <Command.Input bind:value={query} placeholder="Search the docs" aria-label="Search the docs" />
      {#if results.length > 0}
        <Command.List>
          {#each results as { id, page, heading, text } (id)}
            <Command.LinkItem
              href={id}
              value={id}
              onSelect={() => (open = false)}
              class="flex-col gap-0.5 py-2"
            >
              <span class="font-medium">{heading ? `${page}: ${heading}` : page}</span>
              <span class="line-clamp-1 text-xs text-muted-foreground">{excerpt(text)}</span>
            </Command.LinkItem>
          {/each}
        </Command.List>
      {/if}
      <p role="status" class={results.length > 0 ? "sr-only" : "p-6 text-center text-muted-foreground"}>
        {#if failed}
          Search didn't load. Check your connection and reopen this page.
        {:else if results.length > 0}
          {results.length} results
        {:else if query.trim() && index}
          Nothing found for “{query.trim()}”.
        {:else}
          Try “verification code” or “webhook”.
        {/if}
      </p>
    </Command.Root>
  </Dialog.Content>
</Dialog.Root>
