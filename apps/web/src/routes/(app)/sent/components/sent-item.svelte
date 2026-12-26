<script lang="ts">
  import type { MessageSummary } from "#lib/api/types.ts";
  import { relativeTime } from "#lib/relative-time.ts";
  import { Badge } from "@nymveil/ui/badge";

  let { message }: { message: MessageSummary } = $props();
</script>

<li>
  <a
    href={`/sent/${message.id}`}
    class="grid grid-cols-1 gap-0.5 px-4 py-3 text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
  >
    <div class="flex items-center gap-3">
      <span class="min-w-0 flex-1 truncate font-medium">{message.to.join(", ")}</span>
      {#if !message.sentAt}<Badge variant="warning">Not confirmed</Badge>{/if}
      <time datetime={message.createdAt} class="shrink-0 text-xs text-muted-foreground">
        {relativeTime(message.createdAt)}
      </time>
    </div>
    <span class="truncate">{message.subject}</span>
    <span class="truncate text-muted-foreground">{message.preview}</span>
  </a>
</li>
