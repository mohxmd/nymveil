<script lang="ts">
  import InboxIcon from "@lucide/svelte/icons/inbox";

  import * as Empty from "#lib/components/ui/empty/index.ts";
</script>

<Empty.Root>
  <Empty.Header>
    <Empty.Media variant="icon"><InboxIcon aria-hidden="true" /></Empty.Media>
    <Empty.Title>No messages yet</Empty.Title>
    <Empty.Description>Mail sent to your identities will show up here.</Empty.Description>
  </Empty.Header>
</Empty.Root>
