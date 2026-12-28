<script lang="ts">
  import { formatSize } from "#lib/format-size.ts";
  import * as Card from "@nymveil/ui/card";

  import type { PageProps } from "./$types";

  import OperatorForm from "./components/operator-form.svelte";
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

  {#if data.needsOperator}
    <OperatorForm data={data.operatorForm} />
  {/if}

  <Card.Root>
    <Card.Header>
      <Card.Title>Storage</Card.Title>
      <Card.Description>All the mail you have received and sent, attachments included.</Card.Description>
    </Card.Header>
    <Card.Content class="py-3 text-sm">
      {formatSize(data.storageBytes.used)}
      {data.storageBytes.limit === null
        ? "used"
        : `of ${formatSize(data.storageBytes.limit)} used`}
    </Card.Content>
  </Card.Root>
</div>
