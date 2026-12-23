<script lang="ts">
  import ExternalLinkIcon from "@lucide/svelte/icons/external-link";

  import CopyButton from "#lib/components/copy-button.svelte";
  import { Button } from "#lib/components/ui/button/index.ts";

  let { code, link }: { code: string | null; link: string | undefined } = $props();

  // The host is shown because the sender chose the link.
  const host = $derived(link && URL.canParse(link) ? new URL(link).host : null);
</script>

{#if code || host}
  <div class="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/50 p-4">
    {#if code}
      <div>
        <p class="text-xs text-muted-foreground">Verification code</p>
        <div class="flex items-center gap-2">
          <span class="font-mono text-2xl font-semibold tracking-widest">{code}</span>
          <CopyButton label="Code" value={code} />
        </div>
      </div>
    {/if}
    {#if host}
      <Button
        href={link}
        target="_blank"
        rel="noopener noreferrer nofollow"
        variant="outline"
        class="max-w-full"
      >
        <span class="truncate">Open link on {host}</span>
        <ExternalLinkIcon />
      </Button>
    {/if}
  </div>
{/if}
