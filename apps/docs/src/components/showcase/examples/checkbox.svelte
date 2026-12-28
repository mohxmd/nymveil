<script lang="ts">
  import { Checkbox } from "@nymveil/ui/checkbox";
</script>

<div class="grid gap-3">
  <Checkbox label="Email me" checked />
  <Checkbox label="Message me on Discord" description="Only for urgent things." />
  <Checkbox label="Call me" disabled />
</div>
