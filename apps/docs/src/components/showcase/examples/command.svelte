<script lang="ts">
  import * as Command from "@nymveil/ui/command";

  const pages = [
    { title: "Button", href: "#button" },
    { title: "Card", href: "#card" },
    { title: "Dialog", href: "#dialog" },
    { title: "Input", href: "#input" },
  ];
</script>

<Command.Root class="max-w-sm rounded-lg border bg-card" label="Find a component">
  <Command.Input placeholder="Find a component" />
  <Command.List>
    {#each pages as { title, href } (href)}
      <Command.LinkItem {href} value={title}>{title}</Command.LinkItem>
    {/each}
  </Command.List>
</Command.Root>
