<script lang="ts">
  import { Skeleton } from "@nymveil/ui/skeleton";
</script>

<div class="flex w-full max-w-sm items-center gap-3" aria-hidden="true">
  <Skeleton class="size-10 rounded-full" />
  <div class="grid flex-1 gap-2">
    <Skeleton class="h-4 w-2/3" />
    <Skeleton class="h-4" />
  </div>
</div>
