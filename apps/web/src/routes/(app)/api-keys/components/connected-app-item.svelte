<script lang="ts">
  import type { ConnectedApp } from "#lib/api/types.ts";
  import { Badge } from "@nymveil/ui/badge";
  import { relativeTime } from "#lib/relative-time.ts";

  import DisconnectDialog from "./disconnect-dialog.svelte";

  let { app }: { app: ConnectedApp } = $props();

  const name = $derived(app.name ?? "Unnamed app");
</script>

<li class="flex items-center gap-3 px-4 py-3">
  <div class="grid min-w-0 flex-1 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 text-sm font-medium wrap-anywhere">{name}</span>
      {#if app.scope === "all"}<Badge variant="secondary">Full access</Badge>{/if}
    </div>
    <p class="text-xs text-muted-foreground">
      {app.verifiedHost ?? "Unverified"}
      · {app.lastUsedAt ? `used ${relativeTime(app.lastUsedAt)}` : "never used"}
    </p>
  </div>
  <DisconnectDialog id={app.id} {name} />
</li>
