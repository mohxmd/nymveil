<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { Button } from "@nymveil/ui/button";

  let { id, email }: { id: string; email: string } = $props();

  let loading = $state(false);
</script>

<form
  method="POST"
  action="?/resumeSending"
  {@attach enhance(() => {
    loading = true;
    return async ({ result, update }) => {
      await update();
      loading = false;
      if (result.type === "success") toast.success(`${email} can send again.`);
      if (result.type === "failure") toast.error(String(result.data?.message));
    };
  })}
>
  <input type="hidden" name="id" value={id} />
  <Button type="submit" variant="outline" size="sm" {loading} aria-label={`Resume sending for ${email}`}>
    Resume sending
  </Button>
</form>
