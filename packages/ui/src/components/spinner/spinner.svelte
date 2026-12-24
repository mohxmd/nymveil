<script lang="ts">
	import Loader2Icon from "@lucide/svelte/icons/loader-2";
	import type { ComponentProps } from "svelte";

	import { cn } from "#utils.js";

	let {
		class: className,
		role = "status",
		"aria-label": ariaLabel = "Loading",
		...restProps
	}: ComponentProps<typeof Loader2Icon> = $props();
</script>

<Loader2Icon
	{role}
	aria-label={ariaLabel}
	class={cn("size-4 animate-spin motion-reduce:animate-none", className)}
	{...restProps}
/>
