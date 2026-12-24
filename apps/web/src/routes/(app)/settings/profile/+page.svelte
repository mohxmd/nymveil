<script lang="ts">
  import * as Card from "@nymveil/ui/card";

  import type { PageProps } from "./$types";

  import ProfileForm from "./components/profile-form.svelte";
  import VerifyEmail from "./components/verify-email.svelte";

  let { data }: PageProps = $props();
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
</div>
