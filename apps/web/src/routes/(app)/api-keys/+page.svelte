<script lang="ts">
  import KeyIcon from "@lucide/svelte/icons/key-round";
  import PlugIcon from "@lucide/svelte/icons/plug";

  import CopyButton from "#lib/components/copy-button.svelte";
  import SecretDialog from "#lib/components/secret-dialog.svelte";
  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";

  import type { PageProps } from "./$types";

  import ApiKeyItem from "./components/api-key-item.svelte";
  import ConnectedAppItem from "./components/connected-app-item.svelte";
  import CreateApiKeyDialog from "./components/create-api-key-dialog.svelte";

  let { data }: PageProps = $props();

  let newKey = $state<string>();

  const connectCommand = $derived(`claude mcp add --transport http nymveil ${data.mcpUrl}`);
  const keyCommand = $derived(`${connectCommand} --header "Authorization: Bearer ${newKey}"`);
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
        <code class="min-w-0 flex-1 font-mono text-xs break-all">{connectCommand}</code>
        <CopyButton label="Command" value={connectCommand} />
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

  <Card.Root>
    <Card.Header>
      <Card.Title>API keys</Card.Title>
      <Card.Description>For scripts, and for agents that can't sign in.</Card.Description>
      <Card.Action>
        <CreateApiKeyDialog data={data.form} oncreated={(key) => (newKey = key)} />
      </Card.Action>
    </Card.Header>
    <Card.Content class="p-0">
      {#if data.apiKeys.length > 0}
        <ul class="divide-y divide-border/60">
          {#each data.apiKeys as apiKey (apiKey.id)}
            <ApiKeyItem {apiKey} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><KeyIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>No API keys yet</Empty.Title>
            <Empty.Description>
              Give each agent its own key, so you can cut one off without touching the others.
            </Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>
</div>

<SecretDialog
  bind:secret={newKey}
  label="Key"
  title="Copy your API key"
  description="It works like a password and is shown only once."
>
  <div class="grid gap-2 text-sm">
    <p class="text-muted-foreground">Or connect Claude Code with this command:</p>
    <div class="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{keyCommand}</code>
      <CopyButton label="Command" value={keyCommand} />
    </div>
  </div>
</SecretDialog>
