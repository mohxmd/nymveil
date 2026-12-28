<script lang="ts">
  import { Input } from "@nymveil/ui/input";
</script>

<div class="grid w-full max-w-sm gap-3">
  <Input type="email" placeholder="sara@example.com" aria-label="Email" />
  <Input value="Not valid" aria-invalid="true" aria-label="Wrong value" />
  <Input placeholder="Disabled" disabled aria-label="Disabled" />
  <Input variant="ghost" value="Click to rename" aria-label="Project name" />
  <Input type="file" aria-label="File" />
</div>
