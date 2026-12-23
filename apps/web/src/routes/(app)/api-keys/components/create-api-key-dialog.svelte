<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { fromAction } from "svelte/attachments";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "#lib/components/ui/alert/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import * as NativeSelect from "#lib/components/ui/native-select/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import { apiKeySchema, lifetimes, scopes } from "../schema";

  let {
    data,
    oncreated,
  }: {
    data: SuperValidated<Infer<typeof apiKeySchema>>;
    oncreated: (key: string) => void;
  } = $props();

  let open = $state(false);

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(apiKeySchema),
    onResult: ({ result }) => {
      if (result.type !== "success") return;
      open = false;
      oncreated(result.data?.key);
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger class={buttonVariants()}>
    <PlusIcon />
    New key
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>New API key</Dialog.Title>
      <Dialog.Description>Use one key per agent or script.</Dialog.Description>
    </Dialog.Header>

    <form method="POST" action="?/create" class="grid gap-4" {@attach fromAction(enhance)}>
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}

      <Form.Field {form} name="name">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Name</Form.Label>
            <Input
              {...props}
              placeholder="Claude Code"
              autocomplete="off"
              bind:value={$fields.name}
            />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>

      <Form.Field {form} name="scope">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Access</Form.Label>
            <NativeSelect.Root {...props} class="w-full" bind:value={$fields.scope}>
              {#each scopes as { value, label } (value)}
                <NativeSelect.Option {value}>{label}</NativeSelect.Option>
              {/each}
            </NativeSelect.Root>
          {/snippet}
        </Form.Control>
        <Form.Description>
          {scopes.find(({ value }) => value === $fields.scope)?.description}
        </Form.Description>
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
      </Form.Field>

      <Dialog.Footer>
        <Form.Button disabled={$submitting}>
          {#if $submitting}<Spinner />{/if}
          Create
        </Form.Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
