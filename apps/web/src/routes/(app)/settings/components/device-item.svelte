<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { relativeTime } from "#lib/relative-time.ts";

  import type { PageData } from "../$types";

  let { device }: { device: PageData["devices"][number] } = $props();
</script>

<li class="flex items-center gap-3 rounded-lg border border-border/60 bg-card p-4">
  <div class="grid min-w-0 flex-1 gap-0.5">
    <span class="font-medium">{device.name}</span>
    <span class="text-sm text-muted-foreground">Signed in {relativeTime(device.signedInAt)}</span>
  </div>
  {#if device.current}
    <Badge variant="secondary">This device</Badge>
  {:else}
    <form
      method="POST"
      action="?/signOutDevice"
      {@attach enhance(() => async ({ result, update }) => {
        await update();
        if (result.type === "success") toast.success(`${device.name} was signed out.`);
        if (result.type === "failure") toast.error(String(result.data?.message));
      })}
    >
      <input type="hidden" name="id" value={device.id} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        aria-label={`Sign out ${device.name}`}
      >
        Sign out
      </Button>
    </form>
  {/if}
</li>
