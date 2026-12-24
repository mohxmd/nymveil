<script lang="ts">
	import { Command as CommandPrimitive } from "bits-ui";
	import { cn } from "#utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: CommandPrimitive.LinkItemProps = $props();
</script>

<CommandPrimitive.LinkItem
	bind:ref
	data-slot="command-link-item"
	class={cn(
		"flex min-h-8 gap-2 rounded-md px-2.5 py-1 text-[13px] outline-none data-selected:bg-interactive-hover [&_svg]:pointer-events-none [&_svg]:shrink-0",
		className
	)}
	{...restProps}
/>
