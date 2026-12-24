<script lang="ts">
  import { Button } from "@nymveil/ui/button";

  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const content = $derived.by(() => {
    if (!data.error) return { title: "Email confirmed", text: "Thanks, that's all." };
    if (data.error === "SIGN_IN_REQUIRED") {
      return {
        title: "Sign in first",
        text: "Sign in to the account this email belongs to, then open the link again.",
      };
    }
    return {
      title: "This link doesn't work",
      text: "It has probably expired. You can send a new one from Settings.",
    };
  });
</script>

<svelte:head>
  <title>{content.title} · Nymveil</title>
</svelte:head>

<div class="grid gap-2 text-center">
  <h1 class="text-xl font-semibold tracking-tight">{content.title}</h1>
  <p class="text-sm text-muted-foreground">{content.text}</p>
</div>

{#if !data.signedIn}
  <Button href="/login" class="w-full">Sign in</Button>
{:else if data.error}
  <Button href="/settings/profile" class="w-full">Go to Settings</Button>
{:else}
  <Button href="/inbox" class="w-full">Go to your inbox</Button>
{/if}
