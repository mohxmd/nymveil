<script lang="ts">
  const notices = [
    { text: "Settings saved", class: "" },
    { text: "Domain connected", class: "hatched-success border-success/30 bg-success/5" },
    { text: "Domain not connected", class: "hatched-warning border-warning/30 bg-warning/5" },
    {
      text: "Sending is turned off",
      class: "hatched-destructive border-destructive/30 bg-destructive/5",
    },
  ];
</script>

<ul class="grid w-full gap-3 sm:grid-cols-2">
  {#each notices as notice (notice.text)}
    <li class={["hatched rounded-lg border px-4 py-3 text-sm font-medium", notice.class]}>
      {notice.text}
    </li>
  {/each}
</ul>
