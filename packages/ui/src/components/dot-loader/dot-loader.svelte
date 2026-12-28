<script lang="ts" module>
	// Each dot waits for its distance from the middle, so the light moves outward.
	const delays = [
		"",
		"[animation-delay:150ms]",
		"[animation-delay:300ms]",
		"[animation-delay:450ms]",
	];

	// The corners are too far out to have a delay. Leaving them out makes the grid round.
	const dots = Array.from({ length: 25 }, (_, index) => {
		const x = index % 5;
		const y = Math.floor(index / 5);
		return { x, y, delay: delays[Math.abs(x - 2) + Math.abs(y - 2)] };
	}).filter(({ delay }) => delay !== undefined);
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
	data-slot="dot-loader"
	viewBox="0 0 10 10"
	fill="currentColor"
	class={cn("size-5 shrink-0", className)}
	{...restProps}
>
	{#each dots as { x, y, delay } (`${x}-${y}`)}
		<circle
			cx={x * 2 + 1}
			cy={y * 2 + 1}
			r="0.8"
			class={["animate-dot-loader motion-reduce:animate-none", delay]}
		/>
	{/each}
</svg>
