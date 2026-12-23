<script lang="ts">
  import CopyIcon from "@lucide/svelte/icons/copy";
  import { toast } from "svelte-sonner";

  import type { VerificationRecord } from "#lib/api/types.ts";
  import { Button } from "#lib/components/ui/button/index.ts";

  let { record }: { record: VerificationRecord } = $props();

  const rows = $derived([
    { label: "Type", value: record.type },
    { label: "Name", value: record.name },
    { label: "Value", value: record.value },
  ]);

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied.`);
    } catch {
      toast.error("Could not copy. Select the text instead.");
    }
  }
</script>

<div class="grid gap-3 rounded-lg bg-muted/50 p-4 text-sm">
  <p class="text-muted-foreground">
    Add this record where you manage the domain's DNS, then press Verify. Copy it now: the value is
    shown only once. DNS changes can take a few minutes.
  </p>
  <dl class="grid gap-1">
    {#each rows as { label, value } (label)}
      <div class="flex items-center gap-3">
        <dt class="w-12 shrink-0 text-muted-foreground">{label}</dt>
        <dd class="min-w-0 font-mono text-xs break-all">{value}</dd>
        <Button
          variant="ghost"
          size="icon-sm"
          class="ml-auto"
          aria-label={`Copy ${label.toLowerCase()}`}
          onclick={() => copy(label, value)}
        >
          <CopyIcon />
        </Button>
      </div>
    {/each}
  </dl>
</div>
