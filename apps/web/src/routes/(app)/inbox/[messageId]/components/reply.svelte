<script lang="ts">
  import ReplyIcon from "@lucide/svelte/icons/reply";

  import { Button } from "@nymveil/ui/button";

  import ReplyForm from "./reply-form.svelte";

  let { from, to }: { from: string; to: string } = $props();

  let writing = $state(false);
</script>

<section aria-label="Reply" class="shrink-0 border-t p-4 md:px-6">
  {#if writing}
    <ReplyForm {from} {to} onclose={() => (writing = false)} />
  {:else}
    <Button variant="outline" size="sm" onclick={() => (writing = true)}>
      <ReplyIcon aria-hidden="true" />
      Reply
    </Button>
  {/if}
</section>
