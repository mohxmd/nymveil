<script lang="ts">
  import { Separator } from "@nymveil/ui/separator";
</script>

<div class="w-full max-w-sm text-sm">
  <p>Above the line</p>
  <Separator class="my-3" />
  <div class="flex h-5 items-center gap-3">
    <span>Left</span>
    <Separator orientation="vertical" />
    <span>Right</span>
  </div>
</div>
