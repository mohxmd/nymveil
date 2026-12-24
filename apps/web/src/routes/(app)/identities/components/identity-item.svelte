<script lang="ts">
  import SettingsIcon from "@lucide/svelte/icons/settings-2";

  import type { Identity } from "#lib/api/types.ts";
  import CopyButton from "#lib/components/copy-button.svelte";
  import { Badge } from "@nymveil/ui/badge";
  import { Button } from "@nymveil/ui/button";
  import { relativeTime } from "#lib/relative-time.ts";

  import TorchDialog from "./torch-dialog.svelte";

  let { identity }: { identity: Identity } = $props();
</script>

<li class="flex items-center gap-3 px-4 py-3">
  <div class="grid min-w-0 flex-1 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 text-sm font-medium break-words">{identity.label}</span>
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
    {#if identity.createdByName}
      <span class="text-xs wrap-anywhere text-muted-foreground">
        Created by {identity.createdByName}
      </span>
    {/if}
  </div>

  {#if identity.status === "active"}
    <CopyButton label="Address" value={identity.address} />
  {/if}
  {#if identity.status !== "torched"}
    <Button
      href={`/identities/${identity.id}`}
      variant="ghost"
      size="icon-sm"
      aria-label={`Manage ${identity.label}`}
    >
      <SettingsIcon />
    </Button>
  {/if}
  {#if identity.status === "active"}
    <TorchDialog {identity} />
  {/if}
</li>
