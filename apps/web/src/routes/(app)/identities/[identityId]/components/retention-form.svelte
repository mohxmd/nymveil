<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "@nymveil/ui/alert";
  import * as Card from "@nymveil/ui/card";
  import * as Form from "@nymveil/ui/form";
  import * as NativeSelect from "@nymveil/ui/native-select";

  import { retentionSchema, retentions } from "../../schema";

  let {
    data,
    current,
  }: { data: SuperValidated<Infer<typeof retentionSchema>>; current: number } = $props();

  // Agents and scripts can pick any number of hours.
  const options = $derived(
    retentions.some(({ hours }) => hours === current)
      ? retentions
      : [...retentions, { hours: current, label: `${current} hours` }].sort(
          (a, b) => a.hours - b.hours,
        ),
  );

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(retentionSchema),
    resetForm: false,
    onUpdated: ({ form }) => {
      if (form.valid && !form.message) toast.success("Saved.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<Card.Root>
  <Card.Header>
    <Card.Title aria-level={3}>Keep mail for</Card.Title>
    <Card.Description>
      Applies to mail you already have too: a shorter time deletes older messages.
    </Card.Description>
  </Card.Header>
  <form method="POST" action="?/retention" class="contents" {@attach fromAction(enhance)}>
    <Card.Content class="grid gap-4">
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}
      <Form.Field {form} name="hours">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Delete messages after</Form.Label>
            <NativeSelect.Root {...props} class="w-full" bind:value={$fields.hours}>
              {#each options as { hours, label } (hours)}
                <NativeSelect.Option value={hours}>{label}</NativeSelect.Option>
              {/each}
            </NativeSelect.Root>
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>
    </Card.Content>
    <Card.Footer>
      <Form.Button size="sm" loading={$submitting}>Save</Form.Button>
    </Card.Footer>
  </form>
</Card.Root>
