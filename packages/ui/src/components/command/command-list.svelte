<script lang="ts">
	import { Command as CommandPrimitive } from "bits-ui";
	import { cn } from "#utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: CommandPrimitive.ListProps = $props();
</script>

<CommandPrimitive.List
	bind:ref
	data-slot="command-list"
	class={cn("max-h-80 scroll-py-2 overflow-y-auto p-2", className)}
	{...restProps}
/>
