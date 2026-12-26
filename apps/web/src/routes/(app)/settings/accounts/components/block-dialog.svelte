<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import * as AlertDialog from "@nymveil/ui/alert-dialog";
  import { buttonVariants } from "@nymveil/ui/button";

  let { id, email, blocked }: { id: string; email: string; blocked: boolean } = $props();

  let open = $state(false);

  const action = $derived(blocked ? "Unblock" : "Block");
</script>

<AlertDialog.Root bind:open>
  <AlertDialog.Trigger
    class={buttonVariants({ variant: "outline", size: "sm" })}
    aria-label={`${action} ${email}`}
  >
    {action}
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title class="wrap-anywhere">{action} {email}?</AlertDialog.Title>
      <AlertDialog.Description>
        {#if blocked}
          They can sign in again, and their API keys, apps and addresses work again.
        {:else}
          They are signed out and can't sign in. Their API keys and apps stop working, and new mail
          to their addresses is dropped. Mail they already have is kept until it expires.
        {/if}
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action={blocked ? "?/unblock" : "?/block"}
      {@attach enhance(() => {
        const done = `${email} was ${blocked ? "unblocked" : "blocked"}.`;
        return async ({ result, update }) => {
          open = false;
          await update();
          if (result.type === "success") toast.success(done);
          if (result.type === "failure") toast.error(String(result.data?.message));
        };
      })}
    >
      <input type="hidden" name="id" value={id} />
      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <AlertDialog.Action type="submit" variant={blocked ? "default" : "destructive"}>
          {action}
        </AlertDialog.Action>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
