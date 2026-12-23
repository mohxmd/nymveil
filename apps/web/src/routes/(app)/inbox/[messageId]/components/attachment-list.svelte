<script lang="ts">
  import DownloadIcon from "@lucide/svelte/icons/download";

  import type { MessageContent } from "#lib/api/types.ts";
  import { Button } from "#lib/components/ui/button/index.ts";

  let {
    messageId,
    attachments,
  }: { messageId: string; attachments: MessageContent["attachments"] } = $props();

  function formatSize(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
    return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  }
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
