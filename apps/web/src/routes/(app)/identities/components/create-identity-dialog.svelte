<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import type { Domain } from "#lib/api/types.ts";
  import * as Alert from "@nymveil/ui/alert";
  import { buttonVariants } from "@nymveil/ui/button";
  import * as Dialog from "@nymveil/ui/dialog";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";
  import * as NativeSelect from "@nymveil/ui/native-select";

  import { identitySchema, lifetimes } from "../schema";

  let {
    data,
    domains,
  }: { data: SuperValidated<Infer<typeof identitySchema>>; domains: Domain[] } = $props();

  let open = $state(false);

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(identitySchema),
    onUpdated: ({ form }) => {
      if (!form.valid || form.message) return;
      open = false;
      toast.success("Address created.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;

  const domain = $derived(domains.find(({ id }) => id === $fields.domainId));
  const silent = $derived(domain && domain.userId !== null && !domain.lastMailAt);
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger class={buttonVariants({ size: "sm" })}>
    <PlusIcon />
    New identity
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New identity</Dialog.Title>
      <Dialog.Description>Choose a name, or leave it empty for a random one that's hard to guess.</Dialog.Description>
    </Dialog.Header>

    <form method="POST" action="?/create" class="grid gap-4" {@attach fromAction(enhance)}>
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}

      <Form.Field {form} name="label">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Label</Form.Label>
            <Input {...props} placeholder="GitHub" autocomplete="off" bind:value={$fields.label} />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>

      <div class="grid gap-4 sm:grid-cols-2">
        <Form.Field {form} name="name">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Name</Form.Label>
              <Input
                {...props}
                placeholder="Random"
                autocomplete="off"
                autocapitalize="none"
                spellcheck={false}
                bind:value={$fields.name}
              />
            {/snippet}
          </Form.Control>
          <Form.FieldErrors />
        </Form.Field>

        <Form.Field {form} name="domainId">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Domain</Form.Label>
              <NativeSelect.Root {...props} class="w-full" bind:value={$fields.domainId}>
                {#each domains as domain (domain.id)}
                  <NativeSelect.Option value={domain.id}>@{domain.hostname}</NativeSelect.Option>
                {/each}
              </NativeSelect.Root>
            {/snippet}
          </Form.Control>
          <Form.FieldErrors />
        </Form.Field>

        <Form.Field {form} name="lifetime">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Expires</Form.Label>
              <NativeSelect.Root {...props} class="w-full" bind:value={$fields.lifetime}>
                {#each lifetimes as { value, label } (value)}
                  <NativeSelect.Option {value}>{label}</NativeSelect.Option>
                {/each}
              </NativeSelect.Root>
            {/snippet}
          </Form.Control>
          <Form.FieldErrors />
        </Form.Field>

        {#if $fields.lifetime === "date"}
          <Form.Field {form} name="expiresOn">
            <Form.Control>
              {#snippet children({ props })}
                <Form.Label>Last day</Form.Label>
                <Input {...props} type="date" bind:value={$fields.expiresOn} />
              {/snippet}
            </Form.Control>
            <Form.Description>It stops when that day ends, in UTC.</Form.Description>
            <Form.FieldErrors />
          </Form.Field>
        {/if}
      </div>

      {#if silent}
        <Alert.Root>
          <Alert.Description>
            {domain?.hostname} isn't receiving mail yet.
            <a href="/settings/domains">Finish its setup</a> to get mail at this address.
          </Alert.Description>
        </Alert.Root>
      {/if}

      <Dialog.Footer>
        <Form.Button loading={$submitting}>
          Create
        </Form.Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
