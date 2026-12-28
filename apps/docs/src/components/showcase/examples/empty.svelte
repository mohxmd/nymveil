<script lang="ts">
  import FolderIcon from "@lucide/svelte/icons/folder";
  import UnplugIcon from "@lucide/svelte/icons/unplug";
  import { Button } from "@nymveil/ui/button";
  import * as Empty from "@nymveil/ui/empty";
</script>

<div class="grid w-full sm:grid-cols-2">
  <Empty.Root>
    <Empty.Header>
      <Empty.Media variant="icon"><FolderIcon /></Empty.Media>
      <Empty.Title>No projects yet</Empty.Title>
      <Empty.Description>Create one to get started.</Empty.Description>
    </Empty.Header>
    <Empty.Content>
      <Button size="sm">New project</Button>
    </Empty.Content>
  </Empty.Root>
  <Empty.Root>
    <Empty.Header>
      <Empty.Media variant="error"><UnplugIcon /></Empty.Media>
      <Empty.Title>Couldn't load projects</Empty.Title>
      <Empty.Description>Check your connection.</Empty.Description>
    </Empty.Header>
    <Empty.Content>
      <Button size="sm" variant="outline">Try again</Button>
    </Empty.Content>
  </Empty.Root>
</div>
