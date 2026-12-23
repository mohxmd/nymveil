<script lang="ts">
  import type { VerificationRecord } from "#lib/api/types.ts";
  import CopyButton from "#lib/components/copy-button.svelte";

  let { record }: { record: VerificationRecord } = $props();

  const rows = $derived([
    { label: "Type", value: record.type },
    { label: "Name", value: record.name },
    { label: "Value", value: record.value },
  ]);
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
        <dd class="min-w-0 flex-1 font-mono text-xs break-all">{value}</dd>
        <CopyButton {label} {value} />
      </div>
    {/each}
  </dl>
</div>
