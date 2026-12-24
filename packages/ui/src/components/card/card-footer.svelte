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
	class={cn("hatched -mx-1.5 -mb-1.5 gap-2 px-5.5 py-3 flex items-center justify-end", className)}
	{...restProps}
>
	{@render children?.()}
</div>
