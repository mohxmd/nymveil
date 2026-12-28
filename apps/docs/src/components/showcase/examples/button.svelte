<script lang="ts">
  import PlusIcon from "@lucide/svelte/icons/plus";
  import { Button } from "@nymveil/ui/button";

  let saving = $state(false);

  function save() {
    saving = true;
    setTimeout(() => (saving = false), 1500);
  }
</script>

<div class="grid justify-items-center gap-4">
  <div class="flex flex-wrap justify-center gap-2">
    <Button loading={saving} onclick={save}>Save</Button>
    <Button variant="outline">Outline</Button>
    <Button variant="ghost">Ghost</Button>
    <Button variant="destructive">Delete</Button>
    <Button variant="outline" tone="destructive">Remove</Button>
    <Button variant="link">Link</Button>
    <Button disabled>Disabled</Button>
  </div>
  <div class="flex flex-wrap items-center justify-center gap-2">
    <Button size="xs">Extra small</Button>
    <Button size="sm">Small</Button>
    <Button>Default</Button>
    <Button size="lg">Large</Button>
    <Button size="icon" aria-label="Add"><PlusIcon /></Button>
  </div>
</div>
