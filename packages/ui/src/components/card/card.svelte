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
	class={cn("group/card flex flex-col overflow-hidden rounded-lg border border-border/60 bg-card text-sm text-card-foreground", className)}
	{...restProps}
>
	{@render children?.()}
</div>
