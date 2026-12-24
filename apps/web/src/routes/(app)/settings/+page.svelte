<script lang="ts">
  import { providerNames } from "#lib/sign-in-providers.ts";
  import * as Card from "@nymveil/ui/card";

  import type { PageProps } from "./$types";

  import DeleteAccountDialog from "./components/delete-account-dialog.svelte";
  import DeviceItem from "./components/device-item.svelte";
  import PasswordForm from "./components/password-form.svelte";
  import ProfileForm from "./components/profile-form.svelte";
  import VerifyEmail from "./components/verify-email.svelte";

  let { data }: PageProps = $props();

  const hasPassword = $derived(data.signInMethods.includes("credential"));
  const providers = $derived(
    Object.entries(providerNames)
      .filter(([id]) => data.signInMethods.includes(id))
      .map(([, name]) => name)
      .join(" and "),
  );
</script>

<div class="mx-auto grid w-full max-w-2xl gap-6 p-4 sm:p-5">
  <Card.Root>
    <Card.Header>
      <Card.Title>Profile</Card.Title>
    </Card.Header>
    {#if data.canVerifyEmail}
      <VerifyEmail />
    {/if}
    <ProfileForm data={data.profileForm} email={data.user.email} />
  </Card.Root>

  <Card.Root>
    <Card.Header>
      <Card.Title>Password</Card.Title>
      <Card.Description>
        {hasPassword
          ? "Changing it signs you out on all other devices."
          : `You sign in with ${providers}, so you don't have one.`}
      </Card.Description>
    </Card.Header>
    {#if hasPassword}
      <PasswordForm data={data.passwordForm} />
    {/if}
  </Card.Root>

  <Card.Root>
    <Card.Header>
      <Card.Title>Devices</Card.Title>
    </Card.Header>
    <Card.Content class="p-0">
      <ul class="divide-y divide-border/60">
        {#each data.devices as device (device.id)}
          <DeviceItem {device} />
        {/each}
      </ul>
    </Card.Content>
  </Card.Root>

  <Card.Root>
    <Card.Header>
      <Card.Title>Delete account</Card.Title>
      <Card.Description>
        Erases your addresses, mail, domains, destinations and API keys.
      </Card.Description>
      <Card.Action>
        <DeleteAccountDialog data={data.deleteForm} {hasPassword} />
      </Card.Action>
    </Card.Header>
  </Card.Root>
</div>
