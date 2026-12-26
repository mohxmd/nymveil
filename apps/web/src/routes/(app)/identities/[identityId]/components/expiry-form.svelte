<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import type { Identity } from "#lib/api/types.ts";
  import { relativeTime } from "#lib/relative-time.ts";
  import * as Alert from "@nymveil/ui/alert";
  import * as Card from "@nymveil/ui/card";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";
  import * as NativeSelect from "@nymveil/ui/native-select";

  import { expirySchema, lifetimes } from "../../schema";

  let {
    data,
    identity,
  }: { data: SuperValidated<Infer<typeof expirySchema>>; identity: Identity } = $props();

  const expired = $derived(identity.status === "expired");

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(expirySchema),
    resetForm: false,
    onUpdated: ({ form }) => {
      if (form.valid && !form.message) toast.success("Expiry saved.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<Card.Root>
  <Card.Header>
    <Card.Title aria-level={3}>Expiry</Card.Title>
    <Card.Description>
      {#if !identity.expiresAt}
        This address never expires.
      {:else if expired}
        It expired {relativeTime(identity.expiresAt)}. You can bring it back until it is deleted, 30
        days after it expired. Mail sent in between is lost.
      {:else}
        It stops receiving mail {relativeTime(identity.expiresAt)}.
      {/if}
    </Card.Description>
  </Card.Header>
  <form method="POST" action="?/expiry" class="contents" {@attach fromAction(enhance)}>
    <Card.Content class="grid gap-4">
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}
      <Form.Field {form} name="lifetime">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>{expired ? "Expires again" : "Change to"}</Form.Label>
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
    </Card.Content>
    <Card.Footer>
      <Form.Button size="sm" loading={$submitting}>{expired ? "Bring back" : "Save expiry"}</Form.Button>
    </Card.Footer>
  </form>
</Card.Root>
