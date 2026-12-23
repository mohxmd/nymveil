<script lang="ts">
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { superForm, type Infer, type SuperValidated } from "sveltekit-superforms";
  import { zod4Client } from "sveltekit-superforms/adapters";

  import * as Alert from "#lib/components/ui/alert/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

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
  class="grid max-w-sm justify-items-start gap-4 *:w-full"
  {@attach fromAction(enhance)}
>
  {#if $message}
    <Alert.Root variant="destructive"><Alert.Description>{$message}</Alert.Description></Alert.Root>
  {/if}

  <Form.Field {form} name="name">
    <Form.Control>
      {#snippet children({ props })}
        <Form.Label>Name</Form.Label>
        <Input {...props} autocomplete="name" class="h-9" bind:value={$fields.name} />
      {/snippet}
    </Form.Control>
    <Form.FieldErrors />
  </Form.Field>

  <div class="grid gap-1 text-sm">
    <span class="font-medium">Email</span>
    <span class="break-all text-muted-foreground">{email}</span>
  </div>

  <Form.Button class="w-auto!" disabled={$submitting}>
    {#if $submitting}<Spinner />{/if}
    Save name
  </Form.Button>
</form>
