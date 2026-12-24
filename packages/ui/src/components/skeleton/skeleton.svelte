<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from "#utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: WithoutChildren<WithElementRef<HTMLAttributes<HTMLDivElement>>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="skeleton"
	class={cn("rounded-md bg-secondary animate-pulse motion-reduce:animate-none", className)}
	{...restProps}
></div>
