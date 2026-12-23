<script lang="ts">
  import { providerNames } from "#lib/sign-in-providers.ts";

  import type { PageProps } from "./$types";

  import DeleteAccountDialog from "./components/delete-account-dialog.svelte";
  import DeviceItem from "./components/device-item.svelte";
  import PasswordForm from "./components/password-form.svelte";
  import ProfileForm from "./components/profile-form.svelte";

  let { data }: PageProps = $props();

  const hasPassword = $derived(data.signInMethods.includes("credential"));
  const providers = $derived(
    Object.entries(providerNames)
      .filter(([id]) => data.signInMethods.includes(id))
      .map(([, name]) => name)
      .join(" and "),
  );
</script>

<div class="mx-auto grid w-full max-w-3xl gap-10 p-4 md:p-8">
  <section class="grid gap-4">
    <h2 class="font-medium">Profile</h2>
    <ProfileForm data={data.profileForm} email={data.user.email} />
  </section>

  <section class="grid gap-4">
    <div class="grid gap-1">
      <h2 class="font-medium">Password</h2>
      <p class="text-sm text-muted-foreground">
        {hasPassword
          ? "Changing it signs you out on all other devices."
          : `You sign in with ${providers}, so you don't have one.`}
      </p>
    </div>
    {#if hasPassword}
      <PasswordForm data={data.passwordForm} />
    {/if}
  </section>

  <section class="grid gap-4">
    <h2 class="font-medium">Devices</h2>
    <ul class="grid gap-3">
      {#each data.devices as device (device.id)}
        <DeviceItem {device} />
      {/each}
    </ul>
  </section>

  <section class="grid justify-items-start gap-4">
    <div class="grid gap-1">
      <h2 class="font-medium">Delete account</h2>
      <p class="text-sm text-muted-foreground">
        Erases your addresses, mail, domains, destinations and API keys.
      </p>
    </div>
    <DeleteAccountDialog data={data.deleteForm} {hasPassword} />
  </section>
</div>
