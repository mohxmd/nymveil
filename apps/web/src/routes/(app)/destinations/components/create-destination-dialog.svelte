<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "#lib/components/ui/alert/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import * as NativeSelect from "#lib/components/ui/native-select/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import { createDestinationSchema, providers } from "../schema";
  import IncludeCodeField from "./include-code-field.svelte";

  let {
    data,
    onsecret,
  }: {
    data: SuperValidated<Infer<typeof createDestinationSchema>>;
    onsecret: (secret: string) => void;
  } = $props();

  let open = $state(false);

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(createDestinationSchema),
    onResult: ({ result }) => {
      if (result.type !== "success") return;
      open = false;
      toast.success("Destination added.");
      if (result.data?.signingSecret) onsecret(result.data.signingSecret);
    },
  });
  const { form: fields, enhance, errors, message, submitting } = form;
</script>

<Dialog.Root bind:open>
  <Dialog.Trigger class={buttonVariants()}>
    <PlusIcon />
    Add destination
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Add destination</Dialog.Title>
      <Dialog.Description>
        It gets the sender and subject of new mail, never the message itself.
      </Dialog.Description>
    </Dialog.Header>

    <form method="POST" action="?/create" class="grid gap-4" {@attach fromAction(enhance)}>
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}

      <div class="grid gap-4 sm:grid-cols-2">
        <Form.Field {form} name="provider">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Type</Form.Label>
              <NativeSelect.Root
                {...props}
                class="w-full"
                bind:value={$fields.provider}
                onchange={() => errors.clear()}
              >
                {#each providers as { value, label } (value)}
                  <NativeSelect.Option {value}>{label}</NativeSelect.Option>
                {/each}
              </NativeSelect.Root>
            {/snippet}
          </Form.Control>
        </Form.Field>

        <Form.Field {form} name="label">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Label</Form.Label>
              <Input
                {...props}
                placeholder="My phone"
                autocomplete="off"
                bind:value={$fields.label}
              />
            {/snippet}
          </Form.Control>
          <Form.FieldErrors />
        </Form.Field>
      </div>

      {#if $fields.provider === "telegram"}
        <Form.Field {form} name="botToken">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Bot token</Form.Label>
              <Input
                {...props}
                type="password"
                autocomplete="off"
                bind:value={$fields.botToken}
              />
            {/snippet}
          </Form.Control>
          <Form.Description>Create a bot with @BotFather to get one.</Form.Description>
          <Form.FieldErrors />
        </Form.Field>

        <Form.Field {form} name="chatId">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>Chat ID</Form.Label>
              <Input
                {...props}
                placeholder="123456789"
                autocomplete="off"
                bind:value={$fields.chatId}
              />
            {/snippet}
          </Form.Control>
          <Form.Description>
            Send your bot a message first. Bots can't start a conversation.
          </Form.Description>
          <Form.FieldErrors />
        </Form.Field>
      {:else}
        <Form.Field {form} name="url">
          <Form.Control>
            {#snippet children({ props })}
              <Form.Label>{$fields.provider === "discord" ? "Webhook URL" : "URL"}</Form.Label>
              <Input
                {...props}
                type="url"
                placeholder={$fields.provider === "discord"
                  ? "https://discord.com/api/webhooks/…"
                  : "https://example.com/hooks/nymveil"}
                autocomplete="off"
                bind:value={$fields.url}
              />
            {/snippet}
          </Form.Control>
          <Form.Description>
            {$fields.provider === "discord"
              ? "In Discord, open the channel's settings, then Integrations, then Webhooks."
              : "A public address on your server. You get a secret to verify each request."}
          </Form.Description>
          <Form.FieldErrors />
        </Form.Field>
      {/if}

      <Form.Field {form} name="includeVerificationCode">
        <Form.Control>
          {#snippet children({ props })}
            <IncludeCodeField {...props} bind:checked={$fields.includeVerificationCode} />
          {/snippet}
        </Form.Control>
      </Form.Field>

      <Dialog.Footer>
        <Form.Button disabled={$submitting}>
          {#if $submitting}<Spinner />{/if}
          Add
        </Form.Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
