<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import ChevronsUpDownIcon from '@lucide/svelte/icons/chevrons-up-down';
	import { cn, type WithoutChild } from "#utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = "default",
		...restProps
	}: WithoutChild<SelectPrimitive.TriggerProps> & {
		size?: "sm" | "default";
	} = $props();
</script>

<SelectPrimitive.Trigger
	bind:ref
	data-slot="select-trigger"
	data-size={size}
	class={cn(
		"flex h-9 w-fit min-w-0 items-center justify-between gap-2 rounded-md bg-secondary px-3 text-base text-foreground transition-colors outline-none select-none hover:bg-interactive-hover focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-50 aria-invalid:ring-2 aria-invalid:ring-destructive/60 data-placeholder:text-muted-foreground data-[size=sm]:h-7 md:h-8 md:text-xs contrast-more:inset-ring contrast-more:inset-ring-border *:data-[slot=select-value]:flex *:data-[slot=select-value]:min-w-0 *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-2 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
		className
	)}
	{...restProps}
>
	{@render children?.()}
	<ChevronsUpDownIcon class="size-3.5 text-muted-foreground" />
</SelectPrimitive.Trigger>
