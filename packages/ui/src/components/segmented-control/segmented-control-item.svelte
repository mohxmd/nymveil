<script lang="ts">
	import type { HTMLAnchorAttributes } from "svelte/elements";

	import { segmentedControlItem } from "./styles.js";

	let {
		active = false,
		class: className,
		children,
		...restProps
	}: HTMLAnchorAttributes & { active?: boolean } = $props();
</script>

<a
	data-slot="segmented-control-item"
	data-active={active || undefined}
	aria-current={active ? "true" : undefined}
	class={segmentedControlItem(className)}
	{...restProps}
>
	{@render children?.()}
</a>
