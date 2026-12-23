<script lang="ts">
  import ModeToggle from "#lib/components/mode-toggle.svelte";
</script>

<svelte:head>
  <title>Nymveil</title>
</svelte:head>

<!-- Placeholder until the auth screens and the app shell exist. -->
<main class="grid min-h-svh place-content-center justify-items-center gap-4 p-6 text-center">
  <h1 class="text-2xl font-semibold tracking-tight">Nymveil</h1>
  <p class="text-muted-foreground">Email identities for humans and AI agents.</p>
  <ModeToggle />
</main>
