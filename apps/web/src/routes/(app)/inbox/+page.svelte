<script lang="ts">
  import MailOpenIcon from "@lucide/svelte/icons/mail-open";

  import * as Empty from "#lib/components/ui/empty/index.ts";

  import type { PageProps } from "./$types";

  let { data }: PageProps = $props();
</script>

{#if data.messages.length > 0}
  <Empty.Root>
    <Empty.Header>
      <Empty.Media variant="icon"><MailOpenIcon aria-hidden="true" /></Empty.Media>
      <Empty.Title>Select a message</Empty.Title>
    </Empty.Header>
  </Empty.Root>
{/if}
