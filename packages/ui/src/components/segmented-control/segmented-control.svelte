<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";

	import { cn } from "#utils.js";

	let {
		size = "default",
		variant = "default",
		class: className,
		children,
		...restProps
	}: HTMLAttributes<HTMLElement> & {
		size?: "sm" | "default";
		variant?: "default" | "pill";
	} = $props();
</script>

<nav
	data-slot="segmented-control"
	data-size={size}
	data-variant={variant}
	class={cn("group/segmented inline-flex w-fit items-center gap-1 rounded-md bg-secondary p-1 data-[size=sm]:h-8 data-[size=sm]:gap-0.5 data-[size=sm]:p-0.5", className)}
	{...restProps}
>
	{@render children?.()}
</nav>
