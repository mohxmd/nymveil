<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "@nymveil/ui/alert";
  import * as Card from "@nymveil/ui/card";
  import * as Form from "@nymveil/ui/form";
  import { Input } from "@nymveil/ui/input";

  import { profileSchema } from "../schema";

  let { data, email }: { data: SuperValidated<Infer<typeof profileSchema>>; email: string } =
    $props();

  // svelte-ignore state_referenced_locally (superForm tracks later updates itself)
  const form = superForm(data, {
    validators: zod4Client(profileSchema),
    resetForm: false,
    onUpdated: ({ form }) => {
      if (form.valid && !form.message) toast.success("Name saved.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<form
  method="POST"
  action="?/profile"
  class="contents"
  {@attach fromAction(enhance)}
>
  <Card.Content class="grid gap-4 sm:grid-cols-2">
    {#if $message}
      <Alert.Root variant="destructive" class="sm:col-span-2"><Alert.Description>{$message}</Alert.Description></Alert.Root>
    {/if}

    <Form.Field {form} name="name">
      <Form.Control>
        {#snippet children({ props })}
          <Form.Label>Name</Form.Label>
          <Input {...props} autocomplete="name" bind:value={$fields.name} />
        {/snippet}
      </Form.Control>
      <Form.FieldErrors />
    </Form.Field>

    <div class="grid content-start gap-1.5 text-xs">
      <span class="leading-none font-medium">Email</span>
      <span class="flex min-h-8 items-center break-all text-muted-foreground">{email}</span>
    </div>
  </Card.Content>
  <Card.Footer>
    <Form.Button size="sm" loading={$submitting}>Save name</Form.Button>
  </Card.Footer>
</form>
