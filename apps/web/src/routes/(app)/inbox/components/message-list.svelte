<script lang="ts">
  import InboxIcon from "@lucide/svelte/icons/inbox";
  import RefreshIcon from "@lucide/svelte/icons/refresh-cw";
  import XIcon from "@lucide/svelte/icons/x";

  import { invalidate } from "$app/navigation";
  import { page } from "$app/state";
  import type { Identity, MessageSummary } from "#lib/api/types.ts";
  import { formatSize } from "#lib/format-size.ts";
  import { Button } from "@nymveil/ui/button";
  import * as Empty from "@nymveil/ui/empty";
  import * as SegmentedControl from "@nymveil/ui/segmented-control";

  import { inboxHref } from "../inbox-href";
  import IdentityFilter from "./identity-filter.svelte";
  import MessageItem from "./message-item.svelte";
  import SearchForm from "./search-form.svelte";

  let {
    messages,
    identities,
    unreadCount,
    nextCursor,
    reachedLimit,
    almostFull,
  }: {
    messages: MessageSummary[];
    identities: Identity[];
    unreadCount: number;
    nextCursor: string | null;
    /** Today's limit, once it is reached. */
    reachedLimit: number | null;
    /** Bytes of storage, once little is left. */
    almostFull: { used: number; limit: number } | null;
  } = $props();

  let refreshing = $state(false);

  const labels = $derived(new Map(identities.map(({ id, label }) => [id, label])));
  const identityId = $derived(page.url.searchParams.get("identity"));
  const unreadOnly = $derived(page.url.searchParams.get("unread") === "true");
  const search = $derived(page.url.searchParams.get("q")?.trim());
  const cursor = $derived(page.url.searchParams.get("cursor"));

  const hrefWith = (changes: Parameters<typeof inboxHref>[2]) =>
    inboxHref(page.url, page.params.messageId, changes);

  async function refresh() {
    refreshing = true;
    await invalidate("inbox:messages");
    refreshing = false;
  }
</script>

<div class="flex h-12 shrink-0 items-center gap-1 border-b px-3">
  <div class="flex-1">
    <SegmentedControl.Root aria-label="Filter messages">
      <SegmentedControl.Item href={hrefWith({ unread: null, cursor: null })} active={!unreadOnly}>
        All
      </SegmentedControl.Item>
      <SegmentedControl.Item href={hrefWith({ unread: "true", cursor: null })} active={unreadOnly}>
        Unread
        {#if unreadCount > 0}<span class="tabular-nums">{unreadCount}</span>{/if}
      </SegmentedControl.Item>
    </SegmentedControl.Root>
  </div>
  <Button
    variant="ghost"
    size="icon-sm"
    aria-label="Refresh"
    disabled={refreshing}
    onclick={refresh}
  >
    <RefreshIcon class={refreshing ? "animate-spin" : undefined} />
  </Button>
  <IdentityFilter {identities} selected={identityId} />
</div>

<SearchForm />

{#if reachedLimit !== null}
  <p role="status" class="shrink-0 border-b bg-warning/10 px-5 py-2 text-xs">
    You have reached today's limit of {reachedLimit} emails. New mail bounces until midnight UTC.
  </p>
{/if}

{#if almostFull}
  <p role="status" class="shrink-0 border-b bg-warning/10 px-5 py-2 text-xs">
    {formatSize(almostFull.used)} of {formatSize(almostFull.limit)} used. Mail that doesn't fit
    bounces. Delete
    <a
      href={hrefWith({ q: "has:attachment", unread: null, identity: null, cursor: null })}
      class="underline underline-offset-4">mail with attachments</a
    > to make room.
  </p>
{/if}

{#if identityId}
  <div class="flex shrink-0 items-center justify-between gap-2 border-b py-1 pr-3 pl-5 text-sm">
    <span class="truncate">{labels.get(identityId) ?? "Unknown identity"}</span>
    <Button
      href={hrefWith({ identity: null, cursor: null })}
      variant="ghost"
      size="icon-sm"
      aria-label="Show all identities"
    >
      <XIcon />
    </Button>
  </div>
{/if}

{#if messages.length > 0}
  <!-- Opening a message decrypts it, so hovering must not preload it. -->
  <div class="min-h-0 flex-1 overflow-y-auto" data-sveltekit-preload-data="tap">
    <ul class="divide-y border-b" data-sveltekit-reset="false">
      {#each messages as message (message.id)}
        <MessageItem {message} label={labels.get(message.identityId)} />
      {/each}
    </ul>
    {#if cursor || nextCursor}
      <div class="flex justify-between p-3">
        <Button
          href={hrefWith({ cursor: null })}
          variant="ghost"
          size="sm"
          class={cursor ? undefined : "invisible"}
        >
          Newest
        </Button>
        {#if nextCursor}
          <Button href={hrefWith({ cursor: nextCursor })} variant="ghost" size="sm">Older</Button>
        {/if}
      </div>
    {/if}
  </div>
{:else}
  <Empty.Root>
    <Empty.Header>
      <Empty.Media variant="icon"><InboxIcon aria-hidden="true" /></Empty.Media>
      <Empty.Title>
        {#if search}No matches{:else if unreadOnly}No unread messages{:else}No messages yet{/if}
      </Empty.Title>
      {#if search}
        <Empty.Description>
          Search looks at the sender, subject and first lines. Narrow it with from:github,
          to:shop, is:unread, has:attachment or after:2026-12-01.
        </Empty.Description>
      {:else if !unreadOnly}
        <Empty.Description>
          {identityId
            ? "Mail sent to this identity will show up here."
            : "Mail sent to your identities will show up here."}
        </Empty.Description>
      {/if}
    </Empty.Header>
    {#if identities.length === 0}
      <Empty.Content class="flex-row justify-center">
        <Button href="/identities" size="sm">Create an address</Button>
        <Button href="/settings/connected-apps" variant="outline" size="sm">Connect an app</Button>
      </Empty.Content>
    {/if}
  </Empty.Root>
{/if}
