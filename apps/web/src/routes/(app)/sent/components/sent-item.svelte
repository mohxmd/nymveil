<script lang="ts">
  import type { MessageSummary } from "#lib/api/types.ts";
  import { relativeTime } from "#lib/relative-time.ts";
  import { Badge } from "@nymveil/ui/badge";

  import { deliveryProblems, unconfirmed } from "../delivery-problems";

  let { message }: { message: MessageSummary } = $props();
</script>

<li>
  <a
    href={`/sent/${message.id}`}
    class="grid grid-cols-1 gap-0.5 px-5 py-3 text-sm outline-none hover:bg-interactive-hover/50 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
  >
    <div class="flex items-center gap-3">
      <span class="min-w-0 flex-1 truncate font-medium">{message.to.join(", ")}</span>
      <time datetime={message.createdAt} class="shrink-0 text-xs text-muted-foreground">
        {relativeTime(message.createdAt)}
      </time>
    </div>
    <span class="truncate">{message.subject}</span>
    <span class="truncate text-muted-foreground">{message.preview}</span>
    {#if message.deliveryProblem}
      <Badge variant="destructive" class="mt-1">
        {deliveryProblems[message.deliveryProblem].label}
      </Badge>
    {:else if !message.sentAt}
      <Badge variant="warning" class="mt-1">{unconfirmed.label}</Badge>
    {/if}
  </a>
</li>
