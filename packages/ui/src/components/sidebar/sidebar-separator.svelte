<script lang="ts">
	import { Separator } from "#components/separator/index.js";
	import { cn } from "#utils.js";
	import type { ComponentProps } from "svelte";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: ComponentProps<typeof Separator> = $props();
</script>

<Separator
	bind:ref
	data-slot="sidebar-separator"
	data-sidebar="separator"
	class={cn("mx-2 bg-sidebar-border/60 w-auto", className)}
	{...restProps}
/>
