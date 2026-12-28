<script lang="ts">
  import { Label } from "@nymveil/ui/label";
  import { Switch } from "@nymveil/ui/switch";
</script>

<div class="grid gap-3">
  <div class="flex items-center gap-2">
    <Switch id="switch-on" checked />
    <Label for="switch-on">Notifications</Label>
  </div>
  <div class="flex items-center gap-2">
    <Switch id="switch-off" />
    <Label for="switch-off">Weekly summary</Label>
  </div>
</div>
