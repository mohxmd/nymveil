<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "@nymveil/ui/alert";
  import * as Card from "@nymveil/ui/card";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";

  import { operatorSchema } from "../schema";

  let { data }: { data: SuperValidated<Infer<typeof operatorSchema>> } = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(operatorSchema),
    // Not `onUpdated`: this card is gone by then.
    onResult: ({ result }) => {
      if (result.type === "success") toast.success("You are the operator now.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<Card.Root>
  <Card.Header>
    <Card.Title>Become the operator</Card.Title>
    <Card.Description>This Nymveil has none yet. The operator can reply to mail and block accounts.</Card.Description>
  </Card.Header>
  <form method="POST" action="?/operator" class="contents" {@attach fromAction(enhance)}>
    <Card.Content class="grid gap-4">
      {#if $message}
        <Alert.Root variant="destructive"><Alert.Description>{$message}</Alert.Description></Alert.Root>
      {/if}

      <Form.Field {form} name="setupCode">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Setup code</Form.Label>
            <Input
              {...props}
              autocomplete="off"
              placeholder="SETUP_CODE from your settings"
              bind:value={$fields.setupCode}
            />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
    </Card.Content>
    <Card.Footer>
      <Form.Button size="sm" loading={$submitting}>Become operator</Form.Button>
    </Card.Footer>
  </form>
</Card.Root>
