<script lang="ts">
  import { onMount } from "svelte";
  import { fromAction } from "svelte/attachments";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import PasswordInput from "#lib/components/password-input.svelte";
  import * as Alert from "@nymveil/ui/alert";
  import * as Form from "@nymveil/ui/form";

  import type { PageProps } from "./$types";

  import { resetPasswordSchema } from "../schema";

  let { data }: PageProps = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data.form, { validators: zod4Client(resetPasswordSchema) });
  const { form: fields, enhance, message, submitting } = form;

  // The link carries the token after the "#", which only the browser can see.
  onMount(() => {
    $fields.token = location.hash.slice(1);
  });
</script>

<svelte:head>
  <title>Choose a new password · Nymveil</title>
</svelte:head>

<div class="grid gap-2 text-center">
  <h1 class="text-xl font-semibold tracking-tight">Choose a new password</h1>
  <p class="text-sm text-muted-foreground">This signs you out on every device.</p>
</div>

<form method="POST" class="grid gap-4" {@attach fromAction(enhance)}>
  {#if $message}
    <Alert.Root variant="destructive"><Alert.Description>{$message}</Alert.Description></Alert.Root>
  {/if}

  <input type="hidden" name="token" value={$fields.token} />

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

  <Form.Button class="w-full" loading={$submitting}>Change password</Form.Button>
</form>

<p class="text-center text-sm text-muted-foreground">
  <a href="/forgot-password" class="font-medium text-foreground hover:underline">
    Request a new link
  </a>
</p>
