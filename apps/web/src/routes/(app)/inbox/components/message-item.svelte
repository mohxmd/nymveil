<script lang="ts">
  import PaperclipIcon from "@lucide/svelte/icons/paperclip";

  import { page } from "$app/state";
  import type { MessageSummary } from "#lib/api/types.ts";
  import * as Avatar from "@nymveil/ui/avatar";
  import { Badge } from "@nymveil/ui/badge";
  import { StatusDot } from "@nymveil/ui/status-dot";
  import { relativeTime } from "#lib/relative-time.ts";

  import { inboxHref } from "../inbox-href";

  let { message, label }: { message: MessageSummary; label: string | undefined } = $props();

  const unread = $derived(message.readAt === null);
  // The "g" of github.com says more than the "n" of noreply@.
  const initial = $derived(message.from.split("@").at(-1)?.split(".").at(-2)?.[0] ?? "?");
</script>

<li>
  <a
    href={inboxHref(page.url, message.id)}
    aria-current={page.params.messageId === message.id ? "page" : undefined}
    class="relative flex gap-3 py-3 pr-4 pl-5 outline-none hover:bg-interactive-hover/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset aria-[current=page]:bg-muted"
  >
    {#if unread}
      <StatusDot color="primary" class="absolute top-6 left-2" />
      <span class="sr-only">Unread</span>
    {/if}
    <Avatar.Root aria-hidden="true">
      <Avatar.Fallback class="uppercase">{initial}</Avatar.Fallback>
    </Avatar.Root>
    <div class="grid min-w-0 flex-1 grid-cols-1 gap-0.5 text-sm">
      <div class="flex items-baseline justify-between gap-3">
        <span class={["truncate", unread && "font-semibold"]}>{message.from}</span>
        <time datetime={message.createdAt} class="shrink-0 text-xs text-muted-foreground">
          {relativeTime(message.createdAt)}
        </time>
      </div>
      <span class={["truncate", unread && "font-medium"]}>{message.subject || "No subject"}</span>
      {#if message.preview}
        <span class="truncate text-muted-foreground">{message.preview}</span>
      {/if}
      <div class="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
        {#if label}
          <Badge variant="outline" class="min-w-0 shrink"><span class="truncate">{label}</span></Badge>
        {/if}
        {#if message.attachmentCount > 0}
          <span class="flex shrink-0 items-center gap-1">
            <PaperclipIcon class="size-3" aria-hidden="true" />
            {message.attachmentCount}
            <span class="sr-only">attachments</span>
          </span>
        {/if}
      </div>
    </div>
  </a>
</li>
