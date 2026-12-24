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
	data-slot="dialog-header"
	class={cn("-mx-5 -mt-5 rounded-t-lg bg-muted py-4 pr-12 pl-5 gap-1 flex flex-col", className)}
	{...restProps}
>
	{@render children?.()}
</div>
