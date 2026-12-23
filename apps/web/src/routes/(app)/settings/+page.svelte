<script lang="ts">
  import type { PageProps } from "./$types";

  import DeleteAccountDialog from "./components/delete-account-dialog.svelte";
  import DeviceItem from "./components/device-item.svelte";
  import PasswordForm from "./components/password-form.svelte";
  import ProfileForm from "./components/profile-form.svelte";

  let { data }: PageProps = $props();
</script>

<div class="mx-auto grid w-full max-w-3xl gap-10 p-4 md:p-8">
  <section class="grid gap-4">
    <h2 class="font-medium">Profile</h2>
    <ProfileForm data={data.profileForm} email={data.user.email} />
  </section>

  <section class="grid gap-4">
    <div class="grid gap-1">
      <h2 class="font-medium">Password</h2>
      <p class="text-sm text-muted-foreground">Changing it signs you out on all other devices.</p>
    </div>
    <PasswordForm data={data.passwordForm} />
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
    <DeleteAccountDialog data={data.deleteForm} />
  </section>
</div>
