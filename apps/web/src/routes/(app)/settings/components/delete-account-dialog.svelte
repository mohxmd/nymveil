<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import PasswordInput from "#lib/components/password-input.svelte";
  import * as Alert from "#lib/components/ui/alert/index.ts";
  import * as AlertDialog from "#lib/components/ui/alert-dialog/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import { deleteAccountSchema } from "../schema";

  let {
    data,
    hasPassword,
  }: { data: SuperValidated<Infer<typeof deleteAccountSchema>>; hasPassword: boolean } = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, { validators: zod4Client(deleteAccountSchema) });
  const { form: fields, enhance, message, submitting } = form;
</script>

<AlertDialog.Root onOpenChange={() => form.reset()}>
  <AlertDialog.Trigger class={buttonVariants({ variant: "destructive" })}>
    Delete account
  </AlertDialog.Trigger>
  <AlertDialog.Content>
    <AlertDialog.Header>
      <AlertDialog.Title>Delete your account?</AlertDialog.Title>
      <AlertDialog.Description>
        Your addresses stop receiving mail right away, and everything is erased for good. You can't
        undo this.
      </AlertDialog.Description>
    </AlertDialog.Header>
    <form
      method="POST"
      action="?/deleteAccount"
      class="grid gap-4"
      {@attach fromAction(enhance)}
    >
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}

      {#if hasPassword}
      <Form.Field {form} name="password">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Your password</Form.Label>
            <PasswordInput
              {...props}
              autocomplete="current-password"
              bind:value={$fields.password}
            />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
      {/if}

      <AlertDialog.Footer>
        <AlertDialog.Cancel type="button">Cancel</AlertDialog.Cancel>
        <Form.Button variant="destructive" disabled={$submitting}>
          {#if $submitting}<Spinner />{/if}
          Delete account
        </Form.Button>
      </AlertDialog.Footer>
    </form>
  </AlertDialog.Content>
</AlertDialog.Root>
