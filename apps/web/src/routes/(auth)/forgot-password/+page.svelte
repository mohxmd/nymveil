<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "@nymveil/ui/alert";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";

  import type { PageProps } from "./$types";

  import { forgotPasswordSchema } from "../schema";

  let { data, form: result }: PageProps = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data.form, { validators: zod4Client(forgotPasswordSchema) });
  const { form: fields, enhance, message, submitting } = form;
</script>

<svelte:head>
  <title>Reset your password · Nymveil</title>
</svelte:head>

{#if result?.sentTo}
  <div class="grid gap-2 text-center" role="status">
    <h1 class="text-xl font-semibold tracking-tight">Check your inbox</h1>
    <!-- Never says whether the account exists. -->
    <p class="text-sm break-words text-muted-foreground">
      If {result.sentTo} has an account, a reset link is on its way. It works for one hour.
    </p>
  </div>
{:else}
  <h1 class="text-center text-xl font-semibold tracking-tight">Reset your password</h1>

  <form method="POST" class="grid gap-4" {@attach fromAction(enhance)}>
    {#if $message}
      <Alert.Root variant="destructive"><Alert.Description>{$message}</Alert.Description></Alert.Root>
    {/if}

    <Form.Field {form} name="email">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>Email</Form.Label>
          <Input
            {...props}
            type="email"
            autocomplete="email"
            placeholder="you@example.com"
            bind:value={$fields.email}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <Form.Button class="w-full" loading={$submitting}>Send reset link</Form.Button>
  </form>
{/if}

<p class="text-center text-sm text-muted-foreground">
  <a href="/login" class="font-medium text-foreground hover:underline">Back to sign in</a>
</p>
