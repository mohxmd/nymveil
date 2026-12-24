<script lang="ts">
  import PlugIcon from "@lucide/svelte/icons/plug";

  import CopyButton from "#lib/components/copy-button.svelte";
  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import ConnectedAppItem from "./components/connected-app-item.svelte";

  let { data }: PageProps = $props();

  const command = $derived(`claude mcp add --transport http nymveil ${data.mcpUrl}`);
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Connected apps</Card.Title>
      <Card.Description>
        Add this MCP server to Claude, Cursor, or another app, and sign in when it asks.
      </Card.Description>
    </Card.Header>
    <Card.Content class="grid gap-2 py-2">
      <div class="flex items-center gap-2">
        <code class="min-w-0 flex-1 font-mono text-xs break-all">{data.mcpUrl}</code>
        <CopyButton label="URL" value={data.mcpUrl} />
      </div>
      <div class="flex items-center gap-2">
        <code class="min-w-0 flex-1 font-mono text-xs break-all">{command}</code>
        <CopyButton label="Command" value={command} />
      </div>
    </Card.Content>
    <Card.Content class="p-0">
      {#if data.connectedApps.length > 0}
        <ul class="divide-y divide-border/60">
          {#each data.connectedApps as app (app.id)}
            <ConnectedAppItem {app} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><PlugIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>No apps connected</Empty.Title>
            <Empty.Description>
              An app sees only the addresses it creates, unless you allow more.
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>
</div>
