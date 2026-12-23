<script lang="ts">
  import ShieldIcon from "@lucide/svelte/icons/shield-check";

  import { enhance } from "$app/forms";
  import { invalidate } from "$app/navigation";
  import { relativeTime } from "#lib/relative-time.ts";

  import type { PageProps } from "./$types";

  import AttachmentList from "./components/attachment-list.svelte";
  import MessageHtml from "./components/message-html.svelte";
  import MessageToolbar from "./components/message-toolbar.svelte";
  import Verification from "./components/verification.svelte";

  let { data }: PageProps = $props();

  const message = $derived(data.message);
  const content = $derived(data.content);
  const identity = $derived(data.identities.find(({ id }) => id === message.identityId));
  const unreadId = $derived(message.readAt ? null : message.id);
  const attachments = $derived(content.attachments.filter((attachment) => !attachment.inline));
</script>

<!-- Submitted from the open page, not done in `load`, so preloading never marks mail as read. -->
<form
  hidden
  method="POST"
  action="?/read"
  {@attach enhance(() => () => invalidate("inbox:messages"))}
  {@attach (form) => {
    if (unreadId) form.requestSubmit();
  }}
></form>

<MessageToolbar {message} messages={data.messages} />

{#key message.id}
  <article class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 md:p-6">
    <header class="grid gap-1 text-sm">
      <h2 class="text-lg font-semibold break-words">{message.subject || "No subject"}</h2>
      <p class="break-all">{message.from}</p>
      <p class="text-muted-foreground">
        <span class="break-all">To {identity?.address ?? message.to.join(", ")}</span>
        · <time datetime={message.createdAt}>{relativeTime(message.createdAt)}</time>
        · deleted {relativeTime(message.expiresAt)}
      </p>
    </header>

    <Verification code={content.verification.code} link={content.verification.links[0]} />

    {#if attachments.length > 0}
      <AttachmentList messageId={message.id} {attachments} />
    {/if}

    {#if content.blockedRemoteContent > 0}
      <p class="flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldIcon class="size-4 shrink-0" aria-hidden="true" />
        Remote images are blocked so the sender can't see that you opened this.
      </p>
    {/if}

    {#if content.html}
      <MessageHtml html={content.html} />
    {:else if content.text?.trim()}
      <p class="text-sm leading-relaxed break-words whitespace-pre-wrap">{content.text.trim()}</p>
    {:else}
      <p class="text-sm text-muted-foreground">This message is empty.</p>
    {/if}
  </article>
{/key}
