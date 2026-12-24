<script lang="ts">
	import SearchIcon from "@lucide/svelte/icons/search";
	import { Command as CommandPrimitive } from "bits-ui";
	import { cn } from "#utils.js";

	let {
		ref = $bindable(null),
		value = $bindable(""),
		class: className,
		...restProps
	}: CommandPrimitive.InputProps = $props();
</script>

<div data-slot="command-input-wrapper" class="flex h-11 items-center gap-2.5 border-b px-4">
	<SearchIcon class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
	<CommandPrimitive.Input
		bind:ref
		bind:value
		data-slot="command-input"
		class={cn(
			"h-full w-full bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm",
			className
		)}
		{...restProps}
	/>
</div>
