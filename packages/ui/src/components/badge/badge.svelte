<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";

	// Status text is mixed with the foreground because the plain color is too faint on its tint.
	export const badgeVariants = tv({
		base: "gap-1 rounded-full leading-none font-semibold has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&>svg]:size-3! group/badge inline-flex w-fit shrink-0 items-center justify-center overflow-hidden whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring/60 [&>svg]:pointer-events-none",
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground [a]:hover:bg-primary/80",
				secondary: "bg-secondary text-foreground [a]:hover:bg-secondary/80",
				destructive: "bg-destructive/15 text-[color-mix(in_srgb,var(--destructive)_80%,var(--foreground))] dark:bg-destructive/10 [a]:hover:bg-destructive/20",
				success: "bg-success/15 text-[color-mix(in_srgb,var(--success)_65%,var(--foreground))] dark:bg-success/10",
				warning: "bg-warning/15 text-[color-mix(in_srgb,var(--warning)_60%,var(--foreground))] dark:bg-warning/10",
				outline: "inset-ring inset-ring-border text-foreground [a]:hover:bg-interactive-hover",
				ghost: "hover:bg-interactive-hover",
				link: "text-primary underline-offset-4 hover:underline",
				muted: "bg-secondary text-muted-foreground",
			},
			size: {
				sm: "px-2 py-0.5 text-[10px]",
				default: "px-2.5 py-1 text-xs",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	});

	export type BadgeVariant = VariantProps<typeof badgeVariants>["variant"];
	export type BadgeSize = VariantProps<typeof badgeVariants>["size"];
</script>

<script lang="ts">
	import { cn, type WithElementRef } from "#utils.js";
	import type { HTMLAnchorAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		href,
		class: className,
		variant = "default",
		size = "default",
		children,
		...restProps
	}: WithElementRef<HTMLAnchorAttributes> & {
		variant?: BadgeVariant;
		size?: BadgeSize;
	} = $props();
</script>

<svelte:element
	this={href ? "a" : "span"}
	bind:this={ref}
	data-slot="badge"
	{href}
	class={cn(badgeVariants({ variant, size }), className)}
	{...restProps}
>
	{@render children?.()}
</svelte:element>
