<script lang="ts">
  import type { Snippet } from "svelte";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { Switch } from "#lib/components/ui/switch/index.ts";

  let {
    action,
    checked,
    label,
    children,
  }: {
    action: string;
    checked: boolean;
    label: string;
    /** Hidden fields sent with the change. */
    children: Snippet;
  } = $props();
</script>

<!-- The switch shows what is saved: it moves once the server accepts the change. -->
<form
  method="POST"
  {action}
  class="flex"
  {@attach enhance(() => async ({ result, update }) => {
    await update();
    if (result.type === "failure") toast.error(String(result.data?.message));
  })}
>
  {@render children()}
  <Switch type="submit" aria-label={label} bind:checked={() => checked, () => {}} />
</form>
