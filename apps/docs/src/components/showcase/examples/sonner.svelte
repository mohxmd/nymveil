<script lang="ts">
  import { Button } from "@nymveil/ui/button";
  import { Toaster } from "@nymveil/ui/sonner";
  import { toast } from "svelte-sonner";
</script>

<!-- Add the Toaster once, in the layout of the app. -->
<Toaster />

<div class="flex flex-wrap justify-center gap-2">
  <Button variant="outline" onclick={() => toast.success("Changes saved")}>Success</Button>
  <Button variant="outline" onclick={() => toast.error("Couldn't save your changes")}>Error</Button>
</div>
