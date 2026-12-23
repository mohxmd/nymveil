<script lang="ts">
  import { page } from "$app/state";
  import { Button } from "#lib/components/ui/button/index.ts";

  const title = $derived(page.status === 404 ? "Page not found" : "Something went wrong");
</script>

<svelte:head>
  <title>{title} · Nymveil</title>
</svelte:head>

<main class="grid min-h-svh place-content-center justify-items-center gap-4 p-6 text-center">
  <p class="font-mono text-sm text-muted-foreground">{page.status}</p>
  <h1 class="text-2xl font-semibold tracking-tight">{title}</h1>
  {#if page.status !== 404}
    <p class="max-w-sm text-muted-foreground">{page.error?.message}</p>
  {/if}
  <Button href="/" variant="outline">Go home</Button>
</main>
