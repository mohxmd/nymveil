<script lang="ts">
  import ActivityIcon from "@lucide/svelte/icons/activity";

  import * as Empty from "#lib/components/ui/empty/index.ts";

  import type { PageProps } from "./$types";

  import AttemptItem from "./components/attempt-item.svelte";

  let { data }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-3xl gap-6 p-4 md:p-8">
  <p class="text-sm text-muted-foreground">
    The last 50 notifications sent to your
    <a href="/destinations" class="text-foreground underline underline-offset-4">destinations</a>.
    Kept for 30 days.
  </p>

  {#if data.attempts.length > 0}
    <ul class="grid gap-3">
      {#each data.attempts as attempt (attempt.id)}
        <AttemptItem {attempt} />
      {/each}
    </ul>
  {:else}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon"><ActivityIcon aria-hidden="true" /></Empty.Media>
        <Empty.Title>No notifications yet</Empty.Title>
        <Empty.Description>
          They appear here when mail arrives for an address that uses Telegram, Discord or a
          webhook.
        </Empty.Description>
      </Empty.Header>
    </Empty.Root>
  {/if}
</div>
