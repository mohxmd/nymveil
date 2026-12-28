<script lang="ts">
  import CircleAlertIcon from "@lucide/svelte/icons/circle-alert";
  import InfoIcon from "@lucide/svelte/icons/info";
  import * as Alert from "@nymveil/ui/alert";
</script>

<div class="grid w-full max-w-md gap-3">
  <Alert.Root>
    <InfoIcon />
    <Alert.Title>Your trial ends on Friday</Alert.Title>
    <Alert.Description>Add a payment method to keep your projects.</Alert.Description>
  </Alert.Root>
  <Alert.Root variant="destructive">
    <CircleAlertIcon />
    <Alert.Title>Couldn't save your changes</Alert.Title>
    <Alert.Description>Check your connection and try again.</Alert.Description>
  </Alert.Root>
</div>
