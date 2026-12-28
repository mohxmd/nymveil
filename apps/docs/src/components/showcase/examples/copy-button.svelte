<script lang="ts">
  import { CopyButton } from "@nymveil/ui/copy-button";
</script>

<!-- It confirms with a toast, so the app needs a Toaster. -->
<div class="flex items-center gap-2">
  <span class="font-mono text-sm">b3k8d1y6sf@example.com</span>
  <CopyButton value="b3k8d1y6sf@example.com" label="Address" />
</div>
