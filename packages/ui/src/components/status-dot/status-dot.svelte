<script lang="ts" module>
	import { tv, type VariantProps } from "tailwind-variants";

	export const statusDotVariants = tv({
		base: "relative inline-flex size-1.5 shrink-0 rounded-full",
		variants: {
			color: {
				success: "bg-success",
				warning: "bg-warning",
				destructive: "bg-destructive",
				primary: "bg-primary",
				muted: "bg-muted-foreground",
			},
			pulse: {
				true: "after:absolute after:inset-0 after:animate-ping after:rounded-full after:bg-inherit after:opacity-75 motion-reduce:after:animate-none",
			},
		},
		defaultVariants: {
			color: "success",
		},
	});
</script>

<script lang="ts">
	import type { HTMLAttributes } from "svelte/elements";

	import { cn } from "#utils.js";

	let {
		color,
		pulse,
		class: className,
		...restProps
	}: Omit<HTMLAttributes<HTMLSpanElement>, "color"> &
		VariantProps<typeof statusDotVariants> = $props();
</script>

<!-- Color alone says nothing to a screen reader, so put the status in text beside it. -->
<span
	aria-hidden="true"
	data-slot="status-dot"
	class={cn(statusDotVariants({ color, pulse }), className)}
	{...restProps}
></span>
