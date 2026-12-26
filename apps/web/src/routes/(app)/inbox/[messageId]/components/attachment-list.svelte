<script lang="ts">
  import DownloadIcon from "@lucide/svelte/icons/download";

  import type { MessageContent } from "#lib/api/types.ts";
  import { formatSize } from "#lib/format-size.ts";
  import { Button } from "@nymveil/ui/button";

  let {
    messageId,
    attachments,
  }: { messageId: string; attachments: MessageContent["attachments"] } = $props();
</script>

<ul class="flex flex-wrap gap-2" aria-label="Attachments">
  {#each attachments as { index, filename, sizeBytes } (index)}
    <li class="max-w-full">
      <Button
        href={`/api/messages/${encodeURIComponent(messageId)}/attachments/${index}`}
        download
        variant="outline"
        size="sm"
        class="max-w-full"
      >
        <DownloadIcon />
        <span class="truncate">{filename ?? "Unnamed file"}</span>
        <span class="text-muted-foreground">{formatSize(sizeBytes)}</span>
      </Button>
    </li>
  {/each}
</ul>
