<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import PasswordInput from "#lib/components/password-input.svelte";
  import * as Alert from "@nymveil/ui/alert";
  import * as Card from "@nymveil/ui/card";
  import * as Form from "@nymveil/ui/form";

  import { passwordSchema } from "../schema";

  let { data }: { data: SuperValidated<Infer<typeof passwordSchema>> } = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(passwordSchema),
    onUpdated: ({ form }) => {
      if (form.valid && !form.message) toast.success("Password changed.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<form
  method="POST"
  action="?/password"
  class="contents"
  {@attach fromAction(enhance)}
>
  <Card.Content class="grid gap-4 sm:grid-cols-2">
    {#if $message}
      <Alert.Root variant="destructive" class="sm:col-span-2"><Alert.Description>{$message}</Alert.Description></Alert.Root>
    {/if}

    <Form.Field {form} name="currentPassword">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>Current password</Form.Label>
          <PasswordInput
            {...props}
            autocomplete="current-password"
            bind:value={$fields.currentPassword}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Field {form} name="newPassword">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>New password</Form.Label>
          <PasswordInput
            {...props}
            autocomplete="new-password"
            placeholder="At least 8 characters"
            bind:value={$fields.newPassword}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>
  </Card.Content>
  <Card.Footer>
    <Form.Button size="sm" loading={$submitting}>Change password</Form.Button>
  </Card.Footer>
</form>
