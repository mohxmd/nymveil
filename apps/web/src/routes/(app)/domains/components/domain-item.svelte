<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Domain, VerificationRecord } from "#lib/api/types.ts";
  import { Badge } from "#lib/components/ui/badge/index.ts";
  import { Button } from "#lib/components/ui/button/index.ts";
  import { Spinner } from "#lib/components/ui/spinner/index.ts";

  import DnsRecord from "./dns-record.svelte";
  import NewRecordDialog from "./new-record-dialog.svelte";

  let { domain, record }: { domain: Domain; record?: VerificationRecord } = $props();

  let verifying = $state(false);
</script>

<li class="grid gap-4 rounded-lg border border-border/60 bg-card p-4">
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <span class="min-w-0 font-medium break-all">{domain.hostname}</span>
    {#if domain.shared}<Badge variant="outline">Shared</Badge>{/if}
    {#if domain.status === "verified"}
      <Badge variant="success">Verified</Badge>
    {:else if domain.status === "pending"}
      <Badge variant="warning">Pending</Badge>
    {:else}
      <Badge variant="destructive">Revoked</Badge>
    {/if}

    {#if domain.status === "pending"}
      <div class="ml-auto flex gap-2">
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
              if (result.type === "success") toast.success(`${domain.hostname} is verified.`);
            };
          })}
        >
          <input type="hidden" name="domainId" value={domain.id} />
          <Button type="submit" size="sm" disabled={verifying}>
            {#if verifying}<Spinner />{/if}
            Verify
          </Button>
        </form>
      </div>
    {/if}
  </div>

  {#if record}<DnsRecord {record} />{/if}
</li>
