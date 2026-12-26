<script lang="ts">
  import { toast } from "svelte-sonner";
  import { fromAction } from "svelte/attachments";
  import { defaults, superForm } from "sveltekit-superforms";
  import { zod4, zod4Client } from "sveltekit-superforms/adapters";

  import { page } from "$app/state";
  import { Button } from "@nymveil/ui/button";
  import * as Form from "@nymveil/ui/form";
  import { Textarea } from "@nymveil/ui/textarea";

  import { replySchema } from "../schema";

  let { from, to, onclose }: { from: string; to: string; onclose: () => void } = $props();

  const form = superForm(defaults({ id: crypto.randomUUID(), text: "" }, zod4(replySchema)), {
    validators: zod4Client(replySchema),
    // The page's own data doesn't change, and its form result holds the images it loaded.
    applyAction: false,
    invalidateAll: false,
    resetForm: false,
    taintedMessage: "Your reply isn't sent. Leave anyway?",
    onResult: ({ result }) => {
      if (result.type !== "success") return;
      if (result.data?.confirmed) toast.success("Reply sent.");
      else toast.warning("We couldn't confirm that your reply left. See Sent.");
      onclose();
    },
    onError: () => {
      $message = "Something went wrong. Check Sent before you try again.";
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<form
  method="POST"
  action={`?/reply&${page.url.searchParams}`}
  class="grid gap-3"
  {@attach fromAction(enhance)}
>
  <p class="text-xs wrap-anywhere text-muted-foreground">
    From <span class="text-foreground">{from}</span> to <span class="text-foreground">{to}</span>
  </p>
  <input type="hidden" name="id" value={$fields.id} />
  <Form.Field {form} name="text">
    <Form.Control>
      {#snippet children({ props })}
        <Textarea
          {...props}
          aria-label="Your reply"
          class="max-h-[40svh] min-h-28"
          bind:value={$fields.text}
          {@attach (textarea) => textarea.focus()}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
  {#if $message}
    <p role="alert" class="text-xs text-destructive">{$message}</p>
  {/if}
  <div class="flex justify-end gap-2">
    <Button type="button" variant="ghost" size="sm" disabled={$submitting} onclick={onclose}>
      Cancel
    </Button>
    <Form.Button size="sm" loading={$submitting}>Send</Form.Button>
  </div>
</form>
