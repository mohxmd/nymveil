<script lang="ts">
  import ProviderIcon from "#lib/components/provider-icon.svelte";
  import { Badge } from "@nymveil/ui/badge";
  import { StatusDot } from "@nymveil/ui/status-dot";
  import { failureMessages } from "#lib/notification-failures.ts";
  import { relativeTime } from "#lib/relative-time.ts";

  import type { PageData } from "../$types";

  let { attempt }: { attempt: PageData["attempts"][number] } = $props();
</script>

<li class="flex items-start gap-3 rounded-lg border border-border/60 bg-card p-4">
  <ProviderIcon provider={attempt.provider} />
  <div class="grid min-w-0 flex-1 gap-0.5">
    <span class="font-medium break-words">{attempt.destinationLabel}</span>
    <p class="text-sm break-words text-muted-foreground">
      Mail for {attempt.identityLabel}
      · <time datetime={attempt.attemptedAt}>{relativeTime(attempt.attemptedAt)}</time>
    </p>
    {#if attempt.errorCode}
      <p class="mt-1 text-sm">{failureMessages[attempt.errorCode]}</p>
    {/if}
  </div>
  {#if attempt.status === "succeeded"}
    <Badge variant="success">Delivered</Badge>
  {:else if attempt.status === "failed"}
    <Badge variant="destructive">Failed</Badge>
  {:else}
    <Badge variant="outline"><StatusDot color="warning" pulse />Sending</Badge>
  {/if}
</li>
