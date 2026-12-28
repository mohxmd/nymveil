<script lang="ts" module>
	const count = 8;

	// A circle of dots that fade out behind the first one.
	const dots = Array.from({ length: count }, (_, index) => {
		const angle = (index / count) * 2 * Math.PI - Math.PI / 2;
		return {
			x: (12 + 8 * Math.cos(angle)).toFixed(2),
			y: (12 + 8 * Math.sin(angle)).toFixed(2),
			opacity: (count - index) / count,
		};
	});
</script>

<script lang="ts">
	import type { SVGAttributes } from "svelte/elements";

	import { cn } from "#utils.js";

	let {
		class: className,
		role = "status",
		"aria-label": ariaLabel = "Loading",
		...restProps
	}: Omit<SVGAttributes<SVGSVGElement>, "children"> = $props();
</script>

<svg
	{role}
	aria-label={ariaLabel}
	data-slot="spinner"
	viewBox="0 0 24 24"
	fill="currentColor"
	class={cn("size-5 shrink-0 animate-spin [animation-duration:0.75s] motion-reduce:animate-none", className)}
	{...restProps}
>
	{#each dots as { x, y, opacity } (opacity)}
		<circle cx={x} cy={y} r="1.8" {opacity} />
	{/each}
</svg>
