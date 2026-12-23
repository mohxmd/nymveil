<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import { applyAction } from "$app/forms";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import { domainSchema } from "../schema";

  let { data }: { data: SuperValidated<Infer<typeof domainSchema>> } = $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(domainSchema),
    // Applying a failure would clear a DNS record still shown on the page.
    applyAction: false,
    onResult: async ({ result }) => {
      if (result.type === "success") await applyAction(result);
    },
  });
  const { form: fields, enhance, submitting } = form;
</script>

<form method="POST" action="?/add" {@attach fromAction(enhance)}>
  <Form.Field {form} name="hostname">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Add a domain</Form.Label>
        <div class="flex gap-2">
          <Input
            {...props}
            placeholder="example.com"
            autocomplete="off"
            autocapitalize="none"
            spellcheck={false}
            class="h-9"
            bind:value={$fields.hostname}
          />
          <Form.Button size="lg" disabled={$submitting}>
            {#if $submitting}<Spinner />{/if}
            Add
          </Form.Button>
        </div>
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>
</form>
