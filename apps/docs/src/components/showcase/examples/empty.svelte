<script lang="ts">
  import FolderIcon from "@lucide/svelte/icons/folder";
  import { Button } from "@nymveil/ui/button";
  import * as Empty from "@nymveil/ui/empty";
</script>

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
