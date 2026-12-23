<script lang="ts">
  import type { Identity } from "#lib/api/types.ts";
  import CopyButton from "#lib/components/copy-button.svelte";
  import { Badge } from "#lib/components/ui/badge/index.ts";

  import TorchDialog from "./torch-dialog.svelte";

  let { identity }: { identity: Identity } = $props();

  const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  function timeUntil(date: string) {
    const minutes = Math.round((Date.parse(date) - Date.now()) / 60_000);
    if (Math.abs(minutes) < 60) return relativeTime.format(minutes, "minute");
    const hours = Math.round(minutes / 60);
    if (Math.abs(hours) < 24) return relativeTime.format(hours, "hour");
    return relativeTime.format(Math.round(hours / 24), "day");
  }
</script>

<li class="flex items-center gap-3 rounded-lg border p-4">
  <div class="grid min-w-0 flex-1 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 font-medium break-words">{identity.label}</span>
      {#if identity.status === "torched"}
        <Badge variant="destructive">Torched</Badge>
      {:else if identity.status === "expired"}
        <Badge variant="outline">Expired</Badge>
      {:else if identity.expiresAt}
        <Badge variant="outline">Expires {timeUntil(identity.expiresAt)}</Badge>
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
    <TorchDialog {identity} />
  {/if}
</li>
