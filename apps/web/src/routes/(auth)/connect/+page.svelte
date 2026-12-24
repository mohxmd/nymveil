<script lang="ts">
  import { enhance } from "$app/forms";
  import * as Alert from "@nymveil/ui/alert";
  import { Button } from "@nymveil/ui/button";
  import * as Field from "@nymveil/ui/field";
  import * as RadioGroup from "@nymveil/ui/radio-group";

  import type { PageProps } from "./$types";

  let { data, form }: PageProps = $props();

  let submitting = $state(false);

  const title = $derived.by(() => {
    if (!data.app) return "This app can't be connected";
    if (form?.returnTo) return form.connected ? "Connected" : "Cancelled";
    return `Connect ${data.app.name}?`;
  });

  const choices = [
    {
      value: "own",
      label: "Only addresses this app creates",
      description: "It can't see your other addresses or their mail.",
    },
    {
      value: "all",
      label: "All my addresses and mail",
      description: "It can read all your mail, and create or torch any address.",
    },
  ];
</script>

<svelte:head>
  <title>{title} · Nymveil</title>
</svelte:head>

<h1 class="text-center text-xl font-semibold tracking-tight wrap-anywhere">{title}</h1>

{#if !data.app}
  <p class="text-center text-sm text-muted-foreground">
    Its request is incomplete or has expired. Go back to the app and try again.
  </p>
  <Button href="/inbox" variant="outline" class="w-full">Go to your inbox</Button>
{:else if form?.returnTo}
  <p class="text-center text-sm text-muted-foreground">
    Go back to the app to continue. You can close this page.
  </p>
  <Button href={form.returnTo} variant="outline" class="w-full">Open the app again</Button>
{:else}
  <form
    method="POST"
    action="?/allow&{data.query}"
    class="grid gap-4"
    {@attach enhance(() => {
      submitting = true;
      return async ({ result, update }) => {
        await update();
        submitting = false;
        // Not a redirect: the form-action policy would block most apps' addresses.
        if (result.type === "success") location.href = String(result.data?.returnTo);
      };
    })}
  >
    {#if form?.message}
      <Alert.Root variant="destructive">
        <Alert.Description>{form.message}</Alert.Description>
      </Alert.Root>
    {/if}

    {#if data.app.verifiedHost}
      <p class="text-center text-sm text-muted-foreground">
        From <span class="font-medium text-foreground">{data.app.verifiedHost}</span>
      </p>
    {:else}
      <Alert.Root role="note">
        <Alert.Title>Unverified app</Alert.Title>
        <Alert.Description>
          Any app can use this name. Continue only if you just started this yourself.
        </Alert.Description>
      </Alert.Root>
    {/if}

    <RadioGroup.Root name="access" value="own" aria-label="What it can see">
      {#each choices as { value, label, description } (value)}
        {#if value === "own" || data.app.wantsFullAccess}
          <Field.Label>
            <Field.Field orientation="horizontal">
              <Field.Content>
                <Field.Title>{label}</Field.Title>
                <Field.Description>{description}</Field.Description>
              </Field.Content>
              <RadioGroup.Item {value} />
            </Field.Field>
          </Field.Label>
        {/if}
      {/each}
    </RadioGroup.Root>

    <div class="grid grid-cols-2 gap-2">
      <Button type="submit" formaction="?/cancel&{data.query}" variant="outline" disabled={submitting}>
        Cancel
      </Button>
      <Button type="submit" loading={submitting}>Allow</Button>
    </div>

    <p class="text-center text-xs text-muted-foreground">
      Signed in as {data.email}. You will return to
      {data.app.returnHost ?? "an app on this device"}.
    </p>
  </form>
{/if}
