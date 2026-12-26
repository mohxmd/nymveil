<script lang="ts">
  import MenuIcon from "@lucide/svelte/icons/menu";
  import XIcon from "@lucide/svelte/icons/x";
  import { Button } from "@nymveil/ui/button";

  import type { SiteLink } from "#lib/links.ts";

  let { links }: { links: SiteLink[] } = $props();

  let open = $state(false);
  let toggle = $state<HTMLElement | null>(null);

  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || !open) return;
    open = false;
    toggle?.focus();
  }
</script>

<svelte:window onkeydown={closeOnEscape} />

<div class="md:hidden">
  <Button
    bind:ref={toggle}
    variant="ghost"
    size="icon-sm"
    aria-label="Menu"
    aria-expanded={open}
    aria-controls="mobile-menu"
    onclick={() => (open = !open)}
  >
    {#if open}<XIcon />{:else}<MenuIcon />{/if}
  </Button>

  <nav
    id="mobile-menu"
    aria-label="Main"
    hidden={!open}
    class="absolute inset-x-0 top-full border-y bg-background px-2 py-3"
  >
    {#each links as { label, href } (label)}
      <a
        {href}
        onclick={() => (open = false)}
        class="block rounded-md px-3 py-2.5 text-sm font-medium outline-none hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        {label}
      </a>
    {/each}
  </nav>
</div>
