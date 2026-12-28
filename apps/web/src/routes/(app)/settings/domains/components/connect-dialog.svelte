<script lang="ts">
  import { toast } from "svelte-sonner";

  import { enhance } from "$app/forms";
  import type { Domain } from "#lib/api/types.ts";
  import * as Alert from "@nymveil/ui/alert";
  import { Button, buttonVariants } from "@nymveil/ui/button";
  import * as Dialog from "@nymveil/ui/dialog";
  import { Input } from "@nymveil/ui/input";
  import { Label } from "@nymveil/ui/label";

  let { domain }: { domain: Domain } = $props();

  // Cloudflare fills these in on its page, and silently skips any it doesn't know.
  const permissions = [
    { key: "zone_settings", type: "edit" },
    { key: "email_routing_rule", type: "edit" },
  ];
  const tokenUrl = $derived(
    `https://dash.cloudflare.com/profile/api-tokens?${new URLSearchParams({
      permissionGroupKeys: JSON.stringify(permissions),
      accountId: "*",
      zoneId: "all",
      name: `Nymveil ${domain.hostname}`,
    })}`,
  );
  const id = $props.id();

  let open = $state(false);
  let connecting = $state(false);
  let token = $state("");
  let error = $state("");
  let existingRule = $state<{ action: string; target: string | null } | null>(null);

  function reset() {
    token = "";
    error = "";
    existingRule = null;
  }
</script>

<div class="flex flex-wrap items-center gap-3 rounded-lg bg-muted/50 p-4 text-sm">
  <div class="grid min-w-0 flex-1 basis-60 gap-1">
    <p class="font-medium">Let Nymveil set it up</p>
    <p class="text-xs text-muted-foreground">
      For a domain in the Cloudflare account that runs this Nymveil. Or follow the steps below.
    </p>
  </div>

  <Dialog.Root bind:open onOpenChange={reset}>
    <Dialog.Trigger class={buttonVariants({ size: "sm" })}>Connect with Cloudflare</Dialog.Trigger>
    <Dialog.Content>
      <Dialog.Header>
        <Dialog.Title>Connect {domain.hostname}</Dialog.Title>
        <Dialog.Description>
          Nymveil turns on Email Routing in Cloudflare and receives all mail of this domain.
        </Dialog.Description>
      </Dialog.Header>

      <form
        method="POST"
        action="?/connect"
        class="grid gap-4"
        {@attach enhance(() => {
          connecting = true;
          error = "";
          return async ({ result, update }) => {
            connecting = false;
            if (result.type === "success" && result.data?.existingRule) {
              existingRule = result.data.existingRule as typeof existingRule;
            } else if (result.type === "success") {
              open = false;
              reset();
              await update();
              toast.success(`${domain.hostname} is connected.`);
            } else {
              error = String(
                (result.type === "failure" && result.data?.message) ||
                  "Something went wrong. Please try again.",
              );
            }
          };
        })}
      >
        <input type="hidden" name="domainId" value={domain.id} />
        <input type="hidden" name="replaceRule" value={String(existingRule !== null)} />

        {#if error}
          <Alert.Root variant="destructive"><Alert.Description>{error}</Alert.Description></Alert.Root>
        {/if}

        <ol class="grid list-decimal gap-2 pl-4 text-xs text-muted-foreground">
          <li>
            <a
              href={tokenUrl}
              target="_blank"
              rel="noreferrer"
              class="font-medium text-foreground underline">Create a token in Cloudflare</a
            >.
          </li>
          <li>
            Give it two permissions, if they aren't there yet:
            <span class="text-foreground">Zone Settings: Edit</span> and
            <span class="text-foreground">Email Routing Rules: Edit</span>.
          </li>
          <li>
            Under Zone Resources, choose only
            <span class="wrap-anywhere text-foreground">{domain.hostname}</span>. Zone Settings covers more
            than email.
          </li>
        </ol>

        <div class="grid gap-2">
          <Label for="{id}-token">Token</Label>
          <Input
            id="{id}-token"
            name="token"
            type="password"
            autocomplete="off"
            required
            readonly={existingRule !== null}
            aria-describedby="{id}-hint"
            bind:value={token}
          />
          <p id="{id}-hint" class="text-[11px] text-muted-foreground">
            Used once and not kept. Delete it in Cloudflare afterwards.
          </p>
        </div>

        {#if existingRule}
          <Alert.Root>
            <Alert.Description>
              This domain's mail goes to
              <span class="font-medium wrap-anywhere text-foreground">
                {existingRule.target ?? "another place"}</span
              >. If you replace that rule, it comes to Nymveil instead.
            </Alert.Description>
          </Alert.Root>
        {/if}

        <Dialog.Footer>
          <Dialog.Close type="button" class={buttonVariants({ variant: "outline" })}>
            Cancel
          </Dialog.Close>
          <Button
            type="submit"
            variant={existingRule ? "destructive" : "default"}
            loading={connecting}
          >
            {existingRule ? "Replace rule" : "Connect"}
          </Button>
        </Dialog.Footer>
      </form>
    </Dialog.Content>
  </Dialog.Root>
</div>
