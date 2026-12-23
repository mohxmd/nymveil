<script lang="ts">
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import { fromAction } from "svelte/attachments";
  import { toast } from "svelte-sonner";
  import { defaults, superForm } from "sveltekit-superforms";
  import { zod4, zod4Client } from "sveltekit-superforms/adapters";

  import type { Destination } from "#lib/api/types.ts";
  import * as Alert from "#lib/components/ui/alert/index.ts";
  import { buttonVariants } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";
  import * as Form from "#lib/components/ui/form/index.ts";
  import { Input } from "#lib/components/ui/input/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import { editDestinationSchema } from "../schema";
  import IncludeCodeField from "./include-code-field.svelte";

  let { destination }: { destination: Destination } = $props();

  let open = $state(false);

  const saved = $derived({
    id: destination.id,
    label: destination.label,
    includeVerificationCode: destination.includeVerificationCode,
  });

  // svelte-ignore state_referenced_locally (reset with the saved values on every open)
  const form = superForm(defaults(saved, zod4(editDestinationSchema)), {
    id: `edit-${destination.id}`,
    validators: zod4Client(editDestinationSchema),
    resetForm: false,
    onUpdated: ({ form }) => {
      if (!form.valid || form.message) return;
      open = false;
      toast.success("Destination saved.");
    },
  });
  const { form: fields, enhance, message, submitting } = form;
</script>

<Dialog.Root bind:open onOpenChange={(open) => open && form.reset({ data: saved })}>
  <Dialog.Trigger
    class={buttonVariants({ variant: "ghost", size: "icon-sm" })}
    aria-label={`Edit ${destination.label}`}
  >
    <PencilIcon />
  </Dialog.Trigger>
  <Dialog.Content>
    <Dialog.Header>
      <Dialog.Title>Edit destination</Dialog.Title>
      <Dialog.Description>
        To send somewhere else, delete this one and add a new one.
      </Dialog.Description>
    </Dialog.Header>

    <form method="POST" action="?/edit" class="grid gap-4" {@attach fromAction(enhance)}>
      {#if $message}
        <Alert.Root variant="destructive">
          <Alert.Description>{$message}</Alert.Description>
        </Alert.Root>
      {/if}
      <input type="hidden" name="id" value={destination.id} />

      <Form.Field {form} name="label">
        <Form.Control>
          {#snippet children({ props })}
            <Form.Label>Label</Form.Label>
            <Input {...props} autocomplete="off" bind:value={$fields.label} />
          {/snippet}
        </Form.Control>
        <Form.FieldErrors />
      </Form.Field>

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
          Save
        </Form.Button>
      </Dialog.Footer>
    </form>
  </Dialog.Content>
</Dialog.Root>
