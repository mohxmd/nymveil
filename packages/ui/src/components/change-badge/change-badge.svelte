<script lang="ts">
	import type { ComponentProps } from "svelte";

	import { Badge } from "#components/badge/index.js";
	import { cn } from "#utils.js";

	let {
		value,
		lowerIsBetter = false,
		locale = "en",
		class: className,
		...restProps
	}: Omit<ComponentProps<typeof Badge>, "variant" | "children"> & {
		/** In percent: `12` shows as +12%. */
		value: number;
		/** For numbers that should go down, such as errors. */
		lowerIsBetter?: boolean;
		locale?: string;
	} = $props();

	// Rounded first, so a change too small to show has no color either.
	const rounded = $derived(Math.round(value * 10) / 10);
	const variant = $derived.by(() => {
		if (!Number.isFinite(rounded) || rounded === 0) return "muted";
		return rounded > 0 === lowerIsBetter ? "destructive" : "success";
	});
	// Growth from zero has no percentage.
	const text = $derived(
		Number.isFinite(rounded)
			? new Intl.NumberFormat(locale, {
					style: "percent",
					maximumFractionDigits: 1,
					signDisplay: "exceptZero",
				}).format(rounded / 100)
			: "n/a"
	);
</script>

<Badge {variant} class={cn("tabular-nums", className)} {...restProps}>{text}</Badge>
