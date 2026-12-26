<script lang="ts">
  import ArrowLeftIcon from "@lucide/svelte/icons/arrow-left";

  import DeleteMessageDialog from "#lib/components/delete-message-dialog.svelte";
  import { relativeTime } from "#lib/relative-time.ts";
  import { Button } from "@nymveil/ui/button";
  import * as Card from "@nymveil/ui/card";

  import { deliveryProblems, unconfirmed } from "../delivery-problems";
  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();

  const message = $derived(data.message);
  const problem = $derived(
    message.deliveryProblem
      ? deliveryProblems[message.deliveryProblem]
      : message.sentAt
        ? null
        : unconfirmed,
  );
</script>

<div class="mx-auto grid w-full max-w-2xl gap-4 p-4 sm:p-5">
  <div class="flex items-center justify-between">
    <Button href="/sent" variant="ghost" size="sm">
      <ArrowLeftIcon aria-hidden="true" />
      Sent
    </Button>
    <DeleteMessageDialog
      description="Your copy is gone for good. The person you wrote to keeps theirs."
    />
  </div>
  <Card.Root>
    <Card.Header>
      <Card.Title class="wrap-anywhere">{message.subject}</Card.Title>
      <Card.Description class="wrap-anywhere">
        From {message.from} to {message.to.join(", ")} ·
        <time datetime={message.createdAt}>{relativeTime(message.createdAt)}</time>
        · deleted {relativeTime(message.expiresAt)}
      </Card.Description>
    </Card.Header>
    {#if problem}
      <Card.Content class="py-3 text-sm">{problem.explanation}</Card.Content>
    {/if}
    <Card.Content class="py-4">
      <p class="text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap">{data.text}</p>
    </Card.Content>
  </Card.Root>
</div>
