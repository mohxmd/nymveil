<script lang="ts">
  import { onMount } from "svelte";

  import { page } from "$app/state";

  import type { LayoutProps } from "./$types";

  import { refreshOnNewMail } from "./auto-refresh";
  import MessageList from "./components/message-list.svelte";

  let { data, children }: LayoutProps = $props();

  onMount(refreshOnNewMail);

  // Small screens show the list or the message, never both.
  const reading = $derived(page.params.messageId !== undefined);
</script>

<div class="flex h-[calc(100svh-3rem)]">
  <section
    aria-label="Messages"
    class={["min-h-0 w-full flex-col lg:flex lg:w-88 lg:shrink-0 lg:border-r", reading ? "hidden" : "flex"]}
  >
    <MessageList
      messages={data.messages}
      identities={data.identities}
      unreadCount={data.unreadCount}
      nextCursor={data.nextCursor}
      reachedLimit={data.reachedLimit}
      almostFull={data.almostFull}
    />
  </section>
  <div class={["min-h-0 min-w-0 flex-1 flex-col lg:flex", reading ? "flex" : "hidden"]}>
    {@render children()}
  </div>
</div>
