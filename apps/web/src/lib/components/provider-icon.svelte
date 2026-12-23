<script lang="ts">
  import DiscordIcon from "@lucide/svelte/icons/message-circle";
  import InboxIcon from "@lucide/svelte/icons/inbox";
  import TelegramIcon from "@lucide/svelte/icons/send";
  import WebhookIcon from "@lucide/svelte/icons/webhook";

  let { provider }: { provider: string } = $props();

  const icons: Record<string, typeof InboxIcon> = {
    inbox: InboxIcon,
    telegram: TelegramIcon,
    discord: DiscordIcon,
  };
  const Icon = $derived(icons[provider] ?? WebhookIcon);
</script>

<div class="grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
  <Icon class="size-4" aria-hidden="true" />
</div>
