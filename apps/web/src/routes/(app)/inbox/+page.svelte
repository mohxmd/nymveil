<script lang="ts">
  import { Button } from "#lib/components/ui/button/index.ts";
</script>

<svelte:head>
  <title>Inbox · Nymveil</title>
</svelte:head>

<main class="grid min-h-svh place-content-center justify-items-center gap-4">
  <h1 class="text-xl font-semibold tracking-tight">Inbox</h1>
  <form method="POST" action="/logout">
    <Button type="submit" variant="outline">Sign out</Button>
  </form>
</main>
