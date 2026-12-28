<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { superForm } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import PasswordInput from "#lib/components/password-input.svelte";
  import * as Alert from "@nymveil/ui/alert";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";

  import type { PageProps } from "./$types";

  import SocialSignIn from "../components/social-sign-in.svelte";
  import TermsNotice from "../components/terms-notice.svelte";
  import { loginSchema } from "../schema";

  let { data }: PageProps = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data.form, { validators: zod4Client(loginSchema) });
  const { form: fields, enhance, message, submitting } = form;
  const error = $derived($message ?? data.socialError);
</script>

<svelte:head>
  <title>Sign in · Nymveil</title>
</svelte:head>

<h1 class="text-center text-xl font-semibold tracking-tight">Sign in to Nymveil</h1>

<form method="POST" action="?/password&{data.connectQuery}" class="grid gap-4" {@attach fromAction(enhance)}>
  {#if error}
    <Alert.Root variant="destructive"><Alert.Description>{error}</Alert.Description></Alert.Root>
  {:else if data.passwordChanged}
    <Alert.Root role="status">
      <Alert.Description>Password changed. Sign in with the new one.</Alert.Description>
    </Alert.Root>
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

  <Form.Field {form} name="password">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Password</Form.Label>
        <PasswordInput
          {...props}
          autocomplete="current-password"
          placeholder="Enter your password"
          bind:value={$fields.password}
        />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>

  {#if data.emailEnabled}
    <a
      href="/forgot-password"
      class="justify-self-end text-xs text-muted-foreground hover:text-foreground hover:underline"
    >
      Forgot your password?
    </a>
  {/if}

  <Form.Button class="w-full" loading={$submitting}>
    Sign in
  </Form.Button>
</form>

<SocialSignIn providers={data.providers} connectQuery={data.connectQuery} />

<!-- The first sign-in with a provider creates an account. -->
{#if data.siteUrl && data.providers.length > 0 && data.signUp === "open"}
  <TermsNotice siteUrl={data.siteUrl} />
{/if}

{#if data.signUp === "open"}
  <p class="text-center text-sm text-muted-foreground">
    New to Nymveil?
    <a
      href="/register{data.connectQuery && `?${data.connectQuery}`}"
      class="font-medium text-foreground hover:underline"
    >
      Create an account
    </a>
  </p>
{/if}
