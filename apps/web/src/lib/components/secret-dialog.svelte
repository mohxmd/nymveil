<script lang="ts">
  import type { Snippet } from "svelte";

  import CopyButton from "#lib/components/copy-button.svelte";
  import { Button } from "#lib/components/ui/button/index.ts";
  import * as Dialog from "#lib/components/ui/dialog/index.ts";

  let {
    secret = $bindable(),
    label,
    title,
    description,
    children,
  }: {
    /** Open while set. */
    secret: string | undefined;
    label: string;
    title: string;
    description: string;
    children?: Snippet;
  } = $props();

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
      <Dialog.Title>{title}</Dialog.Title>
      <Dialog.Description>{description}</Dialog.Description>
    </Dialog.Header>
    <div class="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{secret}</code>
      <CopyButton {label} value={secret ?? ""} />
    </div>
    {@render children?.()}
    <Dialog.Footer>
      <Button onclick={close}>Done</Button>
    </Dialog.Footer>
  </Dialog.Content>
</Dialog.Root>
