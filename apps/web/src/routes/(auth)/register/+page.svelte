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
  import Turnstile from "../components/turnstile.svelte";
  import { captchaField, registerSchema } from "../schema";

  let { data }: PageProps = $props();

  let turnstile = $state<Turnstile>();
  let passed = $state(false);

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data.form, {
    validators: zod4Client(registerSchema),
    onResult: ({ result }) => {
      if (result.type !== "redirect") turnstile?.reset();
    },
  });
  const { form: fields, enhance, message, submitting } = form;

  const settingUp = $derived(data.signUp === "setup");
  const title = $derived(settingUp ? "Set up your Nymveil" : "Create your account");
</script>

<svelte:head>
  <title>{title} · Nymveil</title>
</svelte:head>

<div class="grid gap-1.5 text-center">
  <h1 class="text-xl font-semibold tracking-tight">{title}</h1>
  {#if settingUp}
    <p class="text-sm text-balance text-muted-foreground">
      The first account runs this Nymveil. After that, sign-up closes.
    </p>
  {/if}
</div>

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

  {#if settingUp}
    <Form.Field {form} name="setupCode">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>Setup code</Form.Label>
          <Input
            {...props}
            autocomplete="off"
            required
            placeholder="SETUP_CODE from your settings"
            bind:value={$fields.setupCode}
          />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>
  {/if}

  {#if data.captchaSiteKey}
    <Turnstile
      bind:this={turnstile}
      bind:passed
      siteKey={data.captchaSiteKey}
      name={captchaField}
    />
  {/if}

  <Form.Button
    class="w-full"
    loading={$submitting}
    disabled={Boolean(data.captchaSiteKey) && !passed}
  >
    Create account
  </Form.Button>
</form>

{#if !settingUp}
  <SocialSignIn providers={data.providers} connectQuery={data.connectQuery} />

  {#if data.siteUrl}
    <TermsNotice siteUrl={data.siteUrl} />
  {/if}

  <p class="text-center text-sm text-muted-foreground">
    Already have an account?
    <a
      href="/login{data.connectQuery && `?${data.connectQuery}`}"
      class="font-medium text-foreground hover:underline"
    >
      Sign in
    </a>
  </p>
{/if}
