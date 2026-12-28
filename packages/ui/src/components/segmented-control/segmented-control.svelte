<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";

	import { segmentedControl, type SegmentedControlLook } from "./styles.js";

	let {
		size = "default",
		variant = "default",
		class: className,
		children,
		...restProps
	}: HTMLAttributes<HTMLElement> & SegmentedControlLook = $props();
</script>

<nav
	data-slot="segmented-control"
	data-size={size}
	data-variant={variant}
	class={segmentedControl(className)}
	{...restProps}
>
	{@render children?.()}
</nav>
