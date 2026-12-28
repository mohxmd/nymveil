<script lang="ts">
  import { Label } from "@nymveil/ui/label";
  import * as RadioGroup from "@nymveil/ui/radio-group";
</script>

<RadioGroup.Root value="read" class="w-fit" aria-label="Access">
  <div class="flex items-center gap-2">
    <RadioGroup.Item id="radio-read" value="read" />
    <Label for="radio-read">Read only</Label>
  </div>
  <div class="flex items-center gap-2">
    <RadioGroup.Item id="radio-write" value="write" />
    <Label for="radio-write">Read and write</Label>
  </div>
</RadioGroup.Root>
