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
  import { Spinner } from "@nymveil/ui/spinner";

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
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger class={buttonVariants()}>
    <PlusIcon />
    New identity
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New identity</Dialog.Title>
      <Dialog.Description>You get a random address that's hard to guess.</Dialog.Description>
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
        <Form.Field {form} name="domainId">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Domain</Form.Label>
              <NativeSelect.Root {...props} class="w-full" bind:value={$fields.domainId}>
                {#each domains as domain (domain.id)}
                  <NativeSelect.Option value={domain.id}>{domain.hostname}</NativeSelect.Option>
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
      </div>

      <Dialog.Footer>
        <Form.Button disabled={$submitting}>
          {#if $submitting}<Spinner />{/if}
          Create
        </Form.Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
