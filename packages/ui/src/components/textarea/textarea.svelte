<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from "#utils.js";
	import type { HTMLTextareaAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		"data-slot": dataSlot = "textarea",
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		"rounded-md bg-secondary px-3 py-2 text-base text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 aria-invalid:ring-2 aria-invalid:ring-destructive/60 md:text-xs flex field-sizing-content min-h-20 w-full resize-y outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50 contrast-more:inset-ring contrast-more:inset-ring-border",
		className
	)}
	bind:value
	{...restProps}></textarea>
