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
	data-slot="card"
	class={cn("gap-1.5 overflow-hidden rounded-xl bg-secondary p-1.5 text-sm text-card-foreground group/card flex flex-col", className)}
	{...restProps}
>
	{@render children?.()}
</div>
