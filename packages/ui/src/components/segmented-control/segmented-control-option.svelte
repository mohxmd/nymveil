<script lang="ts">
	import type { HTMLLabelAttributes } from "svelte/elements";

	import { getPicker } from "./context.js";
	import { cn } from "#utils.js";
	import { segmentedControlItem } from "./styles.js";

	let {
		value,
		class: className,
		children,
		...restProps
	}: HTMLLabelAttributes & { value: string } = $props();

	const picker = getPicker();
</script>

<!-- Real radio buttons, so the arrow keys and forms work without any code. -->
<label
	data-slot="segmented-control-item"
	data-active={picker.value === value || undefined}
	class={segmentedControlItem(cn(picker.disabled ? "pointer-events-none" : "cursor-pointer", className))}
	{...restProps}
>
	<input
		type="radio"
		name={picker.name}
		{value}
		checked={picker.value === value}
		disabled={picker.disabled}
		onchange={() => (picker.value = value)}
		class="sr-only"
	/>
	{@render children?.()}
</label>
