<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";

	import { setPicker } from "./context.js";
	import { cn } from "#utils.js";
	import { segmentedControl, type SegmentedControlLook } from "./styles.js";

	const id = $props.id();

	let {
		value = $bindable(""),
		name = id,
		disabled = false,
		size = "default",
		variant = "default",
		class: className,
		children,
		...restProps
	}: HTMLAttributes<HTMLDivElement> &
		SegmentedControlLook & {
			value?: string;
			/** The name to send the value under in a form. */
			name?: string;
			disabled?: boolean;
		} = $props();

	setPicker({
		get name() {
			return name;
		},
		get value() {
			return value;
		},
		set value(next) {
			value = next;
		},
		get disabled() {
			return disabled;
		},
	});
</script>

<div
	role="radiogroup"
	data-slot="segmented-control"
	data-size={size}
	data-variant={variant}
	aria-disabled={disabled || undefined}
	class={segmentedControl(cn(disabled && "opacity-50", className))}
	{...restProps}
>
	{@render children?.()}
</div>
