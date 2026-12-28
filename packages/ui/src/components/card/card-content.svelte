<script lang="ts">
	import { cn, type WithElementRef } from "#utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="card-content"
	class={cn("px-5 py-4 [[data-slot=card-content]+&]:border-t [[data-slot=card-content]+&]:border-border/60", className)}
	{...restProps}
>
	{@render children?.()}
</div>
