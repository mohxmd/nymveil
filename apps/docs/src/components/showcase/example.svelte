<script lang="ts">
  import type { Component } from "svelte";

  const examples = import.meta.glob<Component>("./examples/*.svelte", {
    eager: true,
    import: "default",
  });

  let { name }: { name: string } = $props();

  const Example = $derived(examples[`./examples/${name}.svelte`]);
</script>

<Example />
