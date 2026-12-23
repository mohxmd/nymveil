<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import type { Domain } from "#lib/api/types.ts";
  import * as Alert from "#lib/components/ui/alert/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import * as NativeSelect from "#lib/components/ui/native-select/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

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
