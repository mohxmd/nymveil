<script lang="ts">
  import type { ApiKey } from "#lib/api/types.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { relativeTime } from "#lib/relative-time.ts";

  import RevokeDialog from "./revoke-dialog.svelte";

  let { apiKey }: { apiKey: ApiKey } = $props();

  const expired = $derived(apiKey.expiresAt !== null && Date.parse(apiKey.expiresAt) <= Date.now());
</script>

<li class="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-4">
  <div class="grid min-w-0 flex-1 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 font-medium break-words">{apiKey.name}</span>
      {#if apiKey.scope === "all"}<Badge variant="secondary">Full access</Badge>{/if}
      {#if expired}
        <Badge variant="destructive">Expired</Badge>
      {:else if apiKey.expiresAt}
        <Badge variant="outline">Expires {relativeTime(apiKey.expiresAt)}</Badge>
      {/if}
    </div>
    <p class="text-xs text-muted-foreground">
      <span class="font-mono">{apiKey.start}…</span>
      · {apiKey.lastUsedAt ? `used ${relativeTime(apiKey.lastUsedAt)}` : "never used"}
    </p>
  </div>
  <RevokeDialog {apiKey} />
</li>
