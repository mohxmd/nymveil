<script lang="ts">
  import SearchIcon from "@lucide/svelte/icons/search";

  import type SearchDialog from "./search-dialog.svelte";

  let open = $state(false);
  let Dialog = $state<typeof SearchDialog>();

  async function show() {
    Dialog ??= (await import("./search-dialog.svelte")).default;
    open = true;
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
    event.preventDefault();
    if (open) open = false;
    else void show();
  }
</script>

<svelte:window {onkeydown} />

<!-- ui-ignore: looks like a search box, not a button -->
<button
  type="button"
  onclick={show}
  class="flex h-9 w-full min-w-0 items-center gap-2.5 rounded-md bg-sidebar-accent/50 px-2.5 text-left text-sm text-muted-foreground outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring/60"
>
  <SearchIcon class="size-4 shrink-0" aria-hidden="true" />
  <span class="truncate">Search the docs</span>
</button>

{#if Dialog}
  <Dialog bind:open />
{/if}
