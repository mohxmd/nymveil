<script lang="ts">
	import type { Snippet } from "svelte";

	import { cn } from "#utils.js";

	let {
		id,
		label,
		description,
		class: className,
		children,
	}: {
		/** The control points at `{id}-label` and `{id}-description`. */
		id: string;
		label: string;
		description?: string;
		class?: string;
		children: Snippet;
	} = $props();
</script>

<label
	data-slot="control-label"
	class={cn("group/control flex w-fit cursor-pointer gap-2 select-none has-disabled:cursor-not-allowed", className)}
>
	<span class="flex h-5 shrink-0 items-center">{@render children()}</span>
	<span class="grid min-w-0 gap-0.5 group-has-disabled/control:opacity-50">
		<span id="{id}-label" class="text-xs leading-5 font-medium text-foreground">{label}</span>
		{#if description}
			<span id="{id}-description" class="text-[11px] text-muted-foreground">{description}</span>
		{/if}
	</span>
</label>
