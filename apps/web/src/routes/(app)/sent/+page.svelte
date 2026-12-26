<script lang="ts">
  import MailCheckIcon from "@lucide/svelte/icons/mail-check";

  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import SentItem from "./components/sent-item.svelte";

  let { data }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-2xl gap-4 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Sent</Card.Title>
      <Card.Description>
        Your replies, kept as long as the mail of the address they came from.
      </Card.Description>
    </Card.Header>
    <Card.Content class="p-0">
      {#if data.messages.length > 0}
        <!-- Opening a message decrypts it, so hovering must not preload it. -->
        <ul class="divide-y divide-border/60" data-sveltekit-preload-data="tap">
          {#each data.messages as message (message.id)}
            <SentItem {message} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><MailCheckIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>Nothing sent yet</Empty.Title>
            <Empty.Description>
              Replies from your inbox show up here. Replying works only where the operator has turned
              it on.
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>
  {#if data.nextCursor || !data.isFirstPage}
    <div class="flex justify-between">
      <Button
        href="/sent"
        variant="ghost"
        size="sm"
        class={data.isFirstPage ? "invisible" : undefined}
      >
        Newest
      </Button>
      {#if data.nextCursor}
        <Button href={`/sent?cursor=${data.nextCursor}`} variant="ghost" size="sm">Older</Button>
      {/if}
    </div>
  {/if}
</div>
