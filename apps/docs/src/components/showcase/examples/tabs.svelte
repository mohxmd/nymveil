<script lang="ts">
  import * as Tabs from "@nymveil/ui/tabs";
</script>

<div class="grid w-full max-w-sm gap-8">
  <Tabs.Root value="html">
    <Tabs.List aria-label="Message format">
      <Tabs.Trigger value="html">HTML</Tabs.Trigger>
      <Tabs.Trigger value="text">Plain text</Tabs.Trigger>
    </Tabs.List>
    <Tabs.Content value="html">The message with its colors and pictures.</Tabs.Content>
    <Tabs.Content value="text">Only the words of the message.</Tabs.Content>
  </Tabs.Root>

  <Tabs.Root value="overview">
    <Tabs.List variant="line" aria-label="Project">
      <Tabs.Trigger value="overview">Overview</Tabs.Trigger>
      <Tabs.Trigger value="members">Members</Tabs.Trigger>
    </Tabs.List>
    <Tabs.Content value="overview">What the project is about.</Tabs.Content>
    <Tabs.Content value="members">Everyone who can open it.</Tabs.Content>
  </Tabs.Root>
</div>
