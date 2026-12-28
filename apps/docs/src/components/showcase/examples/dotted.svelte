<script lang="ts">
  import * as Card from "@nymveil/ui/card";

  const days = [
    { name: "Monday", visits: 42 },
    { name: "Tuesday", visits: 65 },
    { name: "Wednesday", visits: 51 },
    { name: "Thursday", visits: 88 },
    { name: "Friday", visits: 73 },
    { name: "Saturday", visits: 34 },
    { name: "Sunday", visits: 47 },
  ];
</script>

<Card.Root class="w-full max-w-sm">
  <Card.Header>
    <Card.Title>Visits</Card.Title>
    <Card.Description>400 this week</Card.Description>
  </Card.Header>
  <Card.Content class="dotted bg-accent">
    <ul class="flex h-28 items-end gap-2">
      {#each days as { name, visits } (name)}
        <li class="flex-1 rounded-t-sm bg-chart-1" style:height="{visits}%">
          <span class="sr-only">{name}: {visits}</span>
        </li>
      {/each}
    </ul>
  </Card.Content>
</Card.Root>
