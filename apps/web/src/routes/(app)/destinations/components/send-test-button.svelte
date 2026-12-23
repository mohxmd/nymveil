<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Destination } from "#lib/api/types.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  let { destination }: { destination: Destination } = $props();

  let sending = $state(false);
</script>

<form
  method="POST"
  action="?/test"
  {@attach enhance(() => {
    sending = true;
    return async ({ result }) => {
      sending = false;
      if (result.type === "success") toast.success(`Test sent to ${destination.label}.`);
      else if (result.type === "failure") toast.error(String(result.data?.message));
      else toast.error("Couldn't send the test. Try again.");
    };
  })}
>
  <input type="hidden" name="id" value={destination.id} />
  <Button
    type="submit"
    variant="outline"
    size="sm"
    disabled={sending}
    aria-label={`Send a test to ${destination.label}`}
  >
    {#if sending}<Spinner />{/if}
    Test
  </Button>
</form>
