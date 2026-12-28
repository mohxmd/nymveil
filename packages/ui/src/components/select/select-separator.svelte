<script lang="ts">
	import { Separator } from "#components/separator/index.js";
	import { cn } from "#utils.js";
	import type { Separator as SeparatorPrimitive } from "bits-ui";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: SeparatorPrimitive.RootProps = $props();
</script>

<Separator
	bind:ref
	data-slot="select-separator"
	class={cn("pointer-events-none my-0.5 h-px bg-border/60", className)}
	{...restProps}
/>
