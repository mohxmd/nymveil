<script lang="ts">
  import CopyButton from "#lib/components/copy-button.svelte";
  import { Button } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";

  let { secret = $bindable() }: { secret: string | undefined } = $props();

  const close = () => (secret = undefined);
</script>

<!-- Only Done closes it: a stray click outside would lose the secret for good. -->
<Dialog.Root bind:open={() => secret !== undefined, (open) => !open && close()}>
  <Dialog.Content
    showCloseButton={false}
    interactOutsideBehavior="ignore"
    escapeKeydownBehavior="ignore"
  >
    <Dialog.Header>
      <Dialog.Title>Copy your signing secret</Dialog.Title>
      <Dialog.Description>
        Your server uses it to check that requests come from Nymveil. It's shown only once.
      </Dialog.Description>
    </Dialog.Header>
    <div class="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{secret}</code>
      <CopyButton label="Secret" value={secret ?? ""} />
    </div>
    <Dialog.Footer>
      <Button onclick={close}>Done</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
