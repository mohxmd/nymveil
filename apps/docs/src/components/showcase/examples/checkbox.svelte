<script lang="ts">
  import { Checkbox } from "@nymveil/ui/checkbox";
  import { Label } from "@nymveil/ui/label";
</script>

<div class="grid gap-3">
  <div class="flex items-center gap-2">
    <Checkbox id="checkbox-email" checked />
    <Label for="checkbox-email">Email me</Label>
  </div>
  <div class="flex items-center gap-2">
    <Checkbox id="checkbox-discord" />
    <Label for="checkbox-discord">Message me on Discord</Label>
  </div>
  <div class="flex items-center gap-2">
    <Checkbox id="checkbox-phone" disabled />
    <Label for="checkbox-phone">Call me</Label>
  </div>
</div>
