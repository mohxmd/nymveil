<script lang="ts">
	import type { HTMLAnchorAttributes } from "svelte/elements";

	import { cn } from "#utils.js";

	let {
		active = false,
		class: className,
		children,
		...restProps
	}: HTMLAnchorAttributes & { active?: boolean } = $props();
</script>

<a
	data-slot="segmented-control-item"
	aria-current={active ? "true" : undefined}
	class={cn(
		"inline-flex h-6 items-center justify-center gap-1.5 rounded-md px-3 text-xs font-medium text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 aria-[current=true]:bg-card aria-[current=true]:text-foreground aria-[current=true]:shadow-sm group-data-[size=sm]/segmented:px-2 group-data-[size=sm]/segmented:text-[11px] group-data-[variant=pill]/segmented:aria-[current=true]:bg-primary group-data-[variant=pill]/segmented:aria-[current=true]:text-primary-foreground",
		className
	)}
	{...restProps}
>
	{@render children?.()}
</a>
