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
	data-slot="sheet-footer"
	class={cn("mt-auto flex shrink-0 items-center justify-end gap-2 border-t border-border/60 bg-muted px-5 py-3", className)}
	{...restProps}
>
	{@render children?.()}
</div>
