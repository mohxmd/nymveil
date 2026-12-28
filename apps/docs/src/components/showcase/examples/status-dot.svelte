<script lang="ts">
  import { StatusDot } from "@nymveil/ui/status-dot";
</script>

<ul class="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm">
  <li class="flex items-center gap-2"><StatusDot pulse /> Deploying</li>
  <li class="flex items-center gap-2"><StatusDot /> Online</li>
  <li class="flex items-center gap-2"><StatusDot color="warning" /> Slow</li>
  <li class="flex items-center gap-2"><StatusDot color="destructive" /> Down</li>
  <li class="flex items-center gap-2"><StatusDot color="muted" /> Paused</li>
</ul>
