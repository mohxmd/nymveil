<script lang="ts">
  import KeyIcon from "@lucide/svelte/icons/key-round";

  import CopyButton from "#lib/components/copy-button.svelte";
  import SecretDialog from "#lib/components/secret-dialog.svelte";
  import * as Empty from "#lib/components/ui/empty/index.ts";

  import type { PageProps } from "./$types";

  import ApiKeyItem from "./components/api-key-item.svelte";
  import CreateApiKeyDialog from "./components/create-api-key-dialog.svelte";

  let { data }: PageProps = $props();

  let newKey = $state<string>();

  const claudeCommand = $derived(
    `claude mcp add --transport http nymveil ${data.mcpUrl} --header "Authorization: Bearer ${newKey}"`,
  );
</script>

<div class="mx-auto grid w-full max-w-3xl gap-6 p-4 md:p-8">
  <div class="flex items-center justify-between gap-4">
    <p class="text-sm text-muted-foreground">Let AI agents and scripts use Nymveil.</p>
    <CreateApiKeyDialog data={data.form} oncreated={(key) => (newKey = key)} />
  </div>

  {#if data.apiKeys.length > 0}
    <ul class="grid gap-3">
      {#each data.apiKeys as apiKey (apiKey.id)}
        <ApiKeyItem {apiKey} />
      {/each}
    </ul>
  {:else}
    <Empty.Root class="border">
      <Empty.Header>
        <Empty.Media variant="icon"><KeyIcon aria-hidden="true" /></Empty.Media>
        <Empty.Title>No API keys yet</Empty.Title>
        <Empty.Description>
          Give each agent its own key, so you can cut one off without touching the others.
        </Empty.Description>
      </Empty.Header>
    </Empty.Root>
  {/if}

  <section class="grid gap-2 text-sm">
    <h2 class="font-medium">Connect an agent</h2>
    <p class="text-muted-foreground">
      Add this MCP server to your client, with the key in an
      <code class="font-mono text-xs">Authorization: Bearer</code> header.
    </p>
    <div class="flex items-center gap-2 rounded-lg bg-muted/50 p-3">
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{data.mcpUrl}</code>
      <CopyButton label="URL" value={data.mcpUrl} />
    </div>
  </section>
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
      <code class="min-w-0 flex-1 font-mono text-xs break-all">{claudeCommand}</code>
      <CopyButton label="Command" value={claudeCommand} />
    </div>
  </div>
</SecretDialog>
