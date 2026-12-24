<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";

  let sending = $state(false);
</script>

<Card.Content class="flex items-center gap-3 px-4 py-3">
  <div class="grid min-w-0 flex-1 gap-0.5">
    <span class="text-sm font-medium">Confirm your email</span>
    <span class="text-xs text-muted-foreground">Open the link you get to show the address is yours.</span>
  </div>
  <form
    method="POST"
    action="?/verifyEmail"
    {@attach enhance(() => {
      sending = true;
      return async ({ result, update }) => {
        await update();
        sending = false;
        if (result.type === "success") toast.success("Link sent. Check your inbox.");
        if (result.type === "failure") toast.error(String(result.data?.message));
      };
    })}
  >
    <Button type="submit" variant="outline" size="sm" loading={sending}>Send link</Button>
  </form>
</Card.Content>
