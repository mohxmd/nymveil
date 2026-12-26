<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";
  import ChevronDownIcon from "@lucide/svelte/icons/chevron-down";
  import ChevronUpIcon from "@lucide/svelte/icons/chevron-up";
  import MailIcon from "@lucide/svelte/icons/mail";
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import { page } from "$app/state";
  import type { MessageSummary } from "#lib/api/types.ts";
  import DeleteMessageDialog from "#lib/components/delete-message-dialog.svelte";
  import { Button } from "@nymveil/ui/button";

  import { inboxHref } from "../../inbox-href";

  let { message, messages }: { message: MessageSummary; messages: MessageSummary[] } = $props();

  // Compared by position, not index: under "Unread" the open message has left the list.
  const position = ({ createdAt, id }: MessageSummary) => createdAt + id;
  const newer = $derived(messages.findLast((other) => position(other) > position(message)));
  const older = $derived(messages.find((other) => position(other) < position(message)));
</script>

<div class="flex h-12 shrink-0 items-center gap-1 border-b px-3">
  <Button
    href={inboxHref(page.url)}
    variant="ghost"
    size="icon-sm"
    class="lg:hidden"
    aria-label="Back to inbox"
  >
    <ArrowLeftIcon />
  </Button>
  <div class="flex flex-1 gap-1" data-sveltekit-preload-data="tap" data-sveltekit-reset="false">
    <Button
      href={newer && inboxHref(page.url, newer.id)}
      disabled={!newer}
      variant="ghost"
      size="icon-sm"
      aria-label="Newer message"
    >
      <ChevronUpIcon />
    </Button>
    <Button
      href={older && inboxHref(page.url, older.id)}
      disabled={!older}
      variant="ghost"
      size="icon-sm"
      aria-label="Older message"
    >
      <ChevronDownIcon />
    </Button>
  </div>
  <form
    method="POST"
    action={`?/unread&${page.url.searchParams}`}
    {@attach enhance(() => async ({ result, update }) => {
      await update();
      if (result.type === "failure") toast.error(String(result.data?.message));
    })}
  >
    <Button type="submit" variant="ghost" size="icon-sm" aria-label="Mark as unread">
      <MailIcon />
    </Button>
  </form>
  <DeleteMessageDialog description="It's gone for good, attachments included." />
</div>
