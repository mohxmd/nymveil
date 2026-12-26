<script lang="ts">
  import type { Account } from "#lib/api/types.ts";
  import { relativeTime } from "#lib/relative-time.ts";
  import { Badge } from "@nymveil/ui/badge";

  import BlockDialog from "./block-dialog.svelte";
  import ResumeSending from "./resume-sending.svelte";

  let { account, own }: { account: Account; own: boolean } = $props();
</script>

<li class="flex flex-wrap items-center gap-3 px-4 py-3">
  <div class="grid min-w-0 flex-1 basis-36 gap-1">
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 text-sm font-medium wrap-anywhere">{account.email}</span>
      {#if own}<Badge variant="secondary">You</Badge>{/if}
      {#if account.blockedAt}<Badge variant="destructive">Blocked</Badge>{/if}
      {#if account.sendingPausedReason}
        <Badge variant="warning">
          {account.sendingPausedReason === "complaints" ? "Paused: spam reports" : "Paused: bounces"}
        </Badge>
      {/if}
    </div>
    <p class="text-xs wrap-anywhere text-muted-foreground">
      {account.name} · {account.addressCount}
      {account.addressCount === 1 ? "address" : "addresses"} · joined {relativeTime(
        account.createdAt,
      )}
    </p>
  </div>
  <div class="flex shrink-0 flex-wrap justify-end gap-2">
    {#if account.sendingPausedReason}
      <ResumeSending id={account.id} email={account.email} />
    {/if}
    {#if !own}
      <BlockDialog id={account.id} email={account.email} blocked={account.blockedAt !== null} />
    {/if}
  </div>
</li>
