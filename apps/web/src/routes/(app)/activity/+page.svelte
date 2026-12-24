<script lang="ts">
  import ActivityIcon from "@lucide/svelte/icons/activity";

  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import AttemptItem from "./components/attempt-item.svelte";

  let { data }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Notifications</Card.Title>
      <Card.Description>
        The last 50 sent to your
        <a href="/destinations" class="text-foreground underline underline-offset-4">destinations</a>.
        Kept for 30 days.
      </Card.Description>
    </Card.Header>
    <Card.Content class="p-0">
      {#if data.attempts.length > 0}
        <ul class="divide-y divide-border/60">
          {#each data.attempts as attempt (attempt.id)}
            <AttemptItem {attempt} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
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
    </Card.Content>
  </Card.Root>
</div>
