<script lang="ts">
  import RouteIcon from "@lucide/svelte/icons/route";

  import type { Identity } from "#lib/api/types.ts";
  import CopyButton from "#lib/components/copy-button.svelte";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { relativeTime } from "#lib/relative-time.ts";

  import TorchDialog from "./torch-dialog.svelte";

  let { identity }: { identity: Identity } = $props();
</script>

<li class="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-4">
  <div class="grid min-w-0 flex-1 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 font-medium break-words">{identity.label}</span>
      {#if identity.status === "torched"}
        <Badge variant="destructive">Torched</Badge>
      {:else if identity.status === "expired"}
        <Badge variant="outline">Expired</Badge>
      {:else if identity.expiresAt}
        <Badge variant="outline">Expires {relativeTime(identity.expiresAt)}</Badge>
      {/if}
    </div>
    <span
      class={[
        "font-mono text-xs break-all text-muted-foreground",
        identity.status === "torched" && "line-through",
      ]}
    >
      {identity.address}
    </span>
  </div>

  {#if identity.status === "active"}
    <CopyButton label="Address" value={identity.address} />
    <Button
      href={`/identities/${identity.id}`}
      variant="ghost"
      size="icon-sm"
      aria-label={`Choose destinations for ${identity.label}`}
    >
      <RouteIcon />
    </Button>
    <TorchDialog {identity} />
  {/if}
</li>
