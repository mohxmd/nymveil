<script lang="ts">
  import ShieldIcon from "@lucide/svelte/icons/shield-check";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  // How many images failed to load, or undefined before the user asks for them.
  let { blocked }: { blocked: number | undefined } = $props();

  let loading = $state(false);
</script>

{#if blocked === undefined}
  <form
    method="POST"
    action={`?/loadImages&${page.url.searchParams}`}
    class="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-muted-foreground"
    {@attach enhance(() => {
      loading = true;
      return async ({ result, update }) => {
        await update({ refreshAll: false });
        loading = false;
        if (result.type === "failure") toast.error(String(result.data?.message));
      };
    })}
  >
    <p class="flex items-center gap-2">
      <ShieldIcon class="size-4 shrink-0" aria-hidden="true" />
      Remote images are blocked so the sender can't see that you opened this.
    </p>
    <Button type="submit" variant="outline" size="sm" disabled={loading}>
      {#if loading}<Spinner />{/if}
      Load images
    </Button>
  </form>
{:else if blocked > 0}
  <p class="text-xs text-muted-foreground">Some images couldn't be loaded.</p>
{/if}
