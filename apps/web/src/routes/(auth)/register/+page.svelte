<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import PasswordInput from "#lib/components/password-input.svelte";
  import * as Alert from "#lib/components/ui/alert/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import type { PageProps } from "./$types";

  import SocialSignIn from "../components/social-sign-in.svelte";
  import { registerSchema } from "../schema";

  let { data }: PageProps = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data.form, { validators: zod4Client(registerSchema) });
  const { form: fields, enhance, message, submitting } = form;
</script>

<svelte:head>
  <title>Create an account · Nymveil</title>
</svelte:head>

<h1 class="text-center text-xl font-semibold tracking-tight">Create your account</h1>

<form method="POST" class="grid gap-4" {@attach fromAction(enhance)}>
  {#if $message}
    <Alert.Root variant="destructive"><Alert.Description>{$message}</Alert.Description></Alert.Root>
  {/if}

  <Form.Field {form} name="name">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Name</Form.Label>
        <Input
          {...props}
          autocomplete="name"
          placeholder="Your name"
          class="h-9"
          bind:value={$fields.name}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>

  <Form.Field {form} name="email">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Email</Form.Label>
        <Input
          {...props}
          type="email"
          autocomplete="email"
          placeholder="you@example.com"
          class="h-9"
          bind:value={$fields.email}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>

  <Form.Field {form} name="password">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Password</Form.Label>
        <PasswordInput
          {...props}
          autocomplete="new-password"
          placeholder="At least 8 characters"
          bind:value={$fields.password}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>

  <Form.Button size="lg" class="w-full" disabled={$submitting}>
    {#if $submitting}<Spinner />{/if}
    Create account
  </Form.Button>
</form>

<SocialSignIn providers={data.providers} />

<p class="text-center text-sm text-muted-foreground">
  Already have an account?
  <a href="/login" class="font-medium text-foreground hover:underline">Sign in</a>
</p>
