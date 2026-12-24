<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { fromAction } from "svelte/attachments";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "@nymveil/ui/alert";
  import { buttonVariants } from "@nymveil/ui/button";
  import * as Dialog from "@nymveil/ui/dialog";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";
  import * as NativeSelect from "@nymveil/ui/native-select";
  import { Spinner } from "@nymveil/ui/spinner";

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
