<script lang="ts">
  import { page } from "$app/state";
  import { Button } from "#lib/components/ui/button/index.ts";
  import * as Empty from "#lib/components/ui/empty/index.ts";

  import { inboxHref } from "../inbox-href";
</script>

<Empty.Root>
  <Empty.Header>
    <Empty.Title>{page.status === 404 ? "Message not found" : "Couldn't open this message"}</Empty.Title>
    <Empty.Description>
      {page.status === 404 ? "It was deleted or has expired." : page.error?.message}
    </Empty.Description>
  </Empty.Header>
  <Button href={inboxHref(page.url)} variant="outline">Back to inbox</Button>
</Empty.Root>
