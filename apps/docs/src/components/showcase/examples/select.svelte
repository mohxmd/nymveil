<script lang="ts">
  import MailIcon from "@lucide/svelte/icons/mail";
  import WebhookIcon from "@lucide/svelte/icons/webhook";
  import * as Select from "@nymveil/ui/select";

  const periods = [
    { value: "7", label: "7 days" },
    { value: "30", label: "30 days" },
    { value: "90", label: "90 days" },
  ];
  const channels = [
    { value: "email", label: "Email", icon: MailIcon },
    { value: "webhook", label: "Webhook", icon: WebhookIcon },
  ];

  let period = $state("30");
  let channel = $state("");
</script>

<div class="grid w-full max-w-sm gap-4">
  <!-- A plain list. -->
  <Select.Simple aria-label="Keep mail for" class="w-full" items={periods} bind:value={period} />

  <!-- The parts, for icons or groups. -->
  <Select.Root type="single" items={channels} bind:value={channel}>
    <Select.Trigger aria-label="Send to" class="w-full">
      <Select.Value placeholder="Choose where to send it" />
    </Select.Trigger>
    <Select.Content>
      <Select.Group>
        <Select.GroupHeading>Send to</Select.GroupHeading>
        {#each channels as { value, label, icon: Icon } (value)}
          <Select.Item {value} {label}><Icon /> {label}</Select.Item>
        {/each}
      </Select.Group>
    </Select.Content>
  </Select.Root>
</div>
