<script lang="ts">
	import { cn, type WithElementRef } from "#lib/utils.js";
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
	class={cn("-mx-4 -mt-4 rounded-t-lg bg-muted/50 py-3 pr-12 pl-4 gap-1 flex flex-col", className)}
	{...restProps}
>
	{@render children?.()}
</div>
