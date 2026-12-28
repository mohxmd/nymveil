<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Domain, VerificationRecord } from "#lib/api/types.ts";
  import { relativeTime } from "#lib/relative-time.ts";
  import { Badge } from "@nymveil/ui/badge";
  import { Button } from "@nymveil/ui/button";

  import ConnectDialog from "./connect-dialog.svelte";
  import DnsRecord from "./dns-record.svelte";
  import ForwardingKey from "./forwarding-key.svelte";
  import MailSetup from "./mail-setup.svelte";
  import NewRecordDialog from "./new-record-dialog.svelte";
  import RemoveDomainDialog from "./remove-domain-dialog.svelte";

  let {
    domain,
    origin,
    isOperator,
    record,
  }: {
    domain: Domain;
    origin: string;
    isOperator: boolean;
    record?: VerificationRecord;
  } = $props();

  const owned = $derived(domain.userId !== null);

  // For now this works only for domains in the Cloudflare account that runs Nymveil.
  const canConnect = $derived(
    isOperator && owned && domain.status !== "revoked" && !domain.connectedAt && !domain.lastMailAt,
  );

  let verifying = $state(false);
</script>

<li class="grid gap-4 px-4 py-3">
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <span class="min-w-0 text-sm font-medium break-all">{domain.hostname}</span>
    {#if domain.shared}<Badge variant="outline">Shared</Badge>{/if}
    {#if domain.status === "pending"}
      <Badge variant="warning">Not verified</Badge>
    {:else if domain.status === "revoked"}
      <Badge variant="destructive">Revoked</Badge>
    {:else if domain.lastMailAt}
      <Badge variant="success">Receiving mail</Badge>
      <span class="text-xs text-muted-foreground">Last mail {relativeTime(domain.lastMailAt)}</span>
    {:else if owned}
      <Badge variant="warning">No mail yet</Badge>
    {/if}

    {#if owned}
      <div class="ml-auto flex items-center gap-2">
        {#if domain.status === "pending"}
        {#if !record}<NewRecordDialog domainId={domain.id} />{/if}
        <form
          method="POST"
          action="?/verify"
          {@attach enhance(() => {
            verifying = true;
            return async ({ result, update }) => {
              verifying = false;
              // Updating would clear a DNS record still shown on the page.
              if (result.type === "failure") {
                toast.error(String(result.data?.message));
                return;
              }
              await update();
              if (result.type === "success") toast.success(`${domain.hostname} is verified. Now connect its mail.`);
            };
          })}
        >
          <input type="hidden" name="domainId" value={domain.id} />
          <Button type="submit" size="sm" loading={verifying}>
            Verify
          </Button>
        </form>
        {:else if domain.lastMailAt && domain.hasForwardingKey}
          <ForwardingKey {domain} {origin} />
        {/if}
        <RemoveDomainDialog {domain} />
      </div>
    {/if}
  </div>

  {#if canConnect}<ConnectDialog {domain} />{/if}
  {#if record}<DnsRecord {record} />{/if}
  {#if owned && domain.status === "verified" && !domain.lastMailAt}
    <MailSetup {domain} {origin} />
  {/if}
</li>
