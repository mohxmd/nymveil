<script lang="ts">
  import SearchIcon from "@lucide/svelte/icons/search";
  import UserSearchIcon from "@lucide/svelte/icons/user-search";

  import { page } from "$app/state";
  import * as Card from "@nymveil/ui/card";
  import * as Empty from "@nymveil/ui/empty";
  import * as InputGroup from "@nymveil/ui/input-group";

  import type { PageProps } from "./$types";

  import AccountItem from "./components/account-item.svelte";

  let { data }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Accounts</Card.Title>
      <Card.Description>
        Find who is behind an address and block them if they misuse it. Shows the newest 50.
      </Card.Description>
    </Card.Header>
    <Card.Content class="py-3">
      <form role="search" action={page.url.pathname}>
        <InputGroup.Root>
          <InputGroup.Addon><SearchIcon aria-hidden="true" /></InputGroup.Addon>
          <InputGroup.Input
            name="q"
            type="search"
            value={data.search}
            maxlength={320}
            placeholder="Email, Nymveil address or domain"
            aria-label="Search accounts"
            autocomplete="off"
            enterkeyhint="search"
          />
        </InputGroup.Root>
      </form>
    </Card.Content>
    <Card.Content class="p-0">
      {#if data.accounts.length > 0}
        <ul class="divide-y divide-border/60">
          {#each data.accounts as account (account.id)}
            <AccountItem {account} own={account.id === data.ownId} />
          {/each}
        </ul>
      {:else}
        <Empty.Root>
          <Empty.Header>
            <Empty.Media variant="icon"><UserSearchIcon aria-hidden="true" /></Empty.Media>
            <Empty.Title>No account found</Empty.Title>
            <Empty.Description>Addresses and domains must be typed in full.</Empty.Description>
          </Empty.Header>
        </Empty.Root>
      {/if}
    </Card.Content>
  </Card.Root>
</div>
