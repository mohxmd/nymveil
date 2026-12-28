<script lang="ts">
  import { toast } from "svelte-sonner";

  import { refreshAll } from "$app/navigation";
  import type { Domain } from "#lib/api/types.ts";
  import { Button } from "@nymveil/ui/button";

  import ForwardingKey from "./forwarding-key.svelte";

  let { domain, origin }: { domain: Domain; origin: string } = $props();

  let checking = $state(false);

  const testEmail = $derived(
    `Write to test@${domain.hostname} from another email account. The address doesn't have to exist.`,
  );

  async function check() {
    checking = true;
    await refreshAll();
    checking = false;
    if (domain.lastMailAt) toast.success(`${domain.hostname} is receiving mail.`);
    else toast.info("No mail yet. It can take a minute.");
  }
</script>

{#snippet step(number: number, title: string, text: string)}
  <div class="flex min-w-0 flex-1 basis-60 gap-3">
    <span
      class="grid size-6 shrink-0 place-items-center rounded-full bg-background text-xs font-medium ring-1 ring-border"
      aria-hidden="true"
    >
      {number}
    </span>
    <div class="grid min-w-0 flex-1 gap-1">
      <p class="font-medium">{title}</p>
      <p class="text-xs text-muted-foreground">{text}</p>
    </div>
  </div>
{/snippet}

{#snippet checkForMail()}
  <Button variant="outline" size="sm" class={domain.connectedAt ? "" : "ml-9 sm:ml-0"} loading={checking} onclick={check}>
    Check for mail
  </Button>
{/snippet}

{#if domain.connectedAt}
  <div class="grid gap-3 rounded-lg bg-muted/50 p-4 text-sm">
    <div class="flex flex-wrap items-start gap-3">
      <div class="grid min-w-0 flex-1 basis-60 gap-1">
        <p class="font-medium">Send a test email</p>
        <p class="text-xs text-muted-foreground">{testEmail}</p>
      </div>
      {@render checkForMail()}
    </div>
    <p class="text-xs text-muted-foreground">
      You can
      <a
        href="https://dash.cloudflare.com/profile/api-tokens"
        target="_blank"
        rel="noreferrer"
        class="underline hover:text-foreground">delete the token in Cloudflare</a
      > now. Nymveil didn't keep it.
    </p>
  </div>
{:else}
  <div class="grid gap-4 rounded-lg bg-muted/50 p-4 text-sm">
    <ol class="grid gap-4">
      <li class="flex flex-wrap items-start gap-3">
        {@render step(
          1,
          "Deploy the forwarder",
          "A small Worker in your own Cloudflare account that passes your mail to Nymveil. It needs a key.",
        )}
        <div class="pl-9 sm:pl-0"><ForwardingKey {domain} {origin} /></div>
      </li>
      <li class="flex flex-wrap items-start gap-3">
        {@render step(
          2,
          "Send the domain's mail to it",
          `Turn on Email Routing for ${domain.hostname}, enable the catch-all rule and choose the forwarder. If the domain gets mail somewhere else today, that stops.`,
        )}
        <Button
          href="https://dash.cloudflare.com/?to=/:account/email-service/routing"
          target="_blank"
          rel="noreferrer"
          variant="outline"
          size="sm"
          class="ml-9 sm:ml-0"
        >
          Open Cloudflare
        </Button>
      </li>
      <li class="flex flex-wrap items-start gap-3">
        {@render step(
          3,
          "Send a test email",
          testEmail,
        )}
        {@render checkForMail()}
      </li>
    </ol>
    <p class="text-xs text-muted-foreground">
      Do you run Nymveil yourself, with this domain in the same Cloudflare account? Skip step 1 and
      choose Nymveil's own Worker in step 2.
    </p>
  </div>
{/if}
