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
	data-slot="card-footer"
	class={cn("hatched bg-muted px-(--card-spacing) py-3 flex items-center", className)}
	{...restProps}
>
	{@render children?.()}
</div>
