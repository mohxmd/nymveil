<script lang="ts">
  const colors = [
    { name: "background", class: "bg-background" },
    { name: "card", class: "bg-card" },
    { name: "popover", class: "bg-popover" },
    { name: "secondary", class: "bg-secondary" },
    { name: "muted", class: "bg-muted" },
    { name: "interactive-hover", class: "bg-interactive-hover" },
    { name: "interactive-active", class: "bg-interactive-active" },
    { name: "border", class: "bg-border" },
    { name: "primary", class: "bg-primary" },
    { name: "muted-foreground", class: "bg-muted-foreground" },
    { name: "ring", class: "bg-ring" },
    { name: "chart-1", class: "bg-chart-1" },
    { name: "chart-2", class: "bg-chart-2" },
    { name: "chart-3", class: "bg-chart-3" },
    { name: "chart-4", class: "bg-chart-4" },
    { name: "chart-5", class: "bg-chart-5" },
    { name: "info", class: "bg-info" },
    { name: "success", class: "bg-success" },
    { name: "warning", class: "bg-warning" },
    { name: "destructive", class: "bg-destructive" },
  ];
</script>

<ul class="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
  {#each colors as color (color.name)}
    <li>
      <div class={["h-12 rounded-md border", color.class]}></div>
      <p class="mt-1.5 truncate font-mono text-xs text-muted-foreground">{color.name}</p>
    </li>
  {/each}
</ul>
