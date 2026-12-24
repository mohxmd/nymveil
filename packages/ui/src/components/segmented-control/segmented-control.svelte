<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";

	import { cn } from "#utils.js";

	let { class: className, children, ...restProps }: HTMLAttributes<HTMLElement> = $props();
</script>

<nav
	data-slot="segmented-control"
	class={cn("inline-flex w-fit items-center gap-1 rounded-md bg-secondary p-1", className)}
	{...restProps}
>
	{@render children?.()}
</nav>
