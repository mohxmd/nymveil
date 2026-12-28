<script lang="ts" module>
	import { type VariantProps, tv } from "tailwind-variants";
	import { Spinner } from "#components/spinner/index.js";
	import { cn, type WithElementRef } from "#utils.js";
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from "svelte/elements";

	export const buttonVariants = tv({
		base: "rounded-md text-sm font-semibold focus-visible:ring-2 focus-visible:ring-ring/60 active:scale-[0.98] motion-reduce:active:scale-100 aria-invalid:ring-2 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg:not([class*='size-'])]:size-4 group/button relative inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-[color,background-color,box-shadow,filter,opacity,scale] outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
		variants: {
			variant: {
				default: "bg-primary text-primary-foreground shadow-xs hover:brightness-115 active:brightness-90 dark:hover:brightness-85 dark:active:brightness-75",
				outline: "bg-secondary text-foreground hover:bg-interactive-hover active:bg-interactive-active aria-expanded:bg-interactive-hover",
				secondary: "bg-secondary text-foreground hover:bg-interactive-hover active:bg-interactive-active aria-expanded:bg-interactive-hover",
				ghost: "text-muted-foreground hover:bg-interactive-hover hover:text-foreground active:bg-interactive-active active:text-foreground aria-expanded:bg-interactive-hover aria-expanded:text-foreground",
				destructive: "bg-destructive text-destructive-foreground shadow-xs hover:brightness-115 active:brightness-90 dark:hover:brightness-85 dark:active:brightness-75",
				link: "text-primary underline-offset-4 hover:underline",
			},
			/** Colors a quieter button for a dangerous action. */
			tone: {
				neutral: "",
				destructive: "",
			},
			size: {
				default: "h-9 gap-2 px-3.5 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
				xs: "h-6 gap-1 px-2 text-xs has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
				sm: "h-8 gap-2 px-3 text-xs has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5 [&_svg:not([class*='size-'])]:size-3.5",
				lg: "h-10 gap-2 px-4 has-data-[icon=inline-end]:pr-3.5 has-data-[icon=inline-start]:pl-3.5",
				icon: "size-9",
				"icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
				"icon-sm": "size-8",
				"icon-lg": "size-10",
			},
		},
		compoundVariants: [
			{
				variant: ["outline", "secondary"],
				tone: "destructive",
				class: "bg-destructive/10 text-destructive hover:bg-destructive/15",
			},
			{
				variant: "ghost",
				tone: "destructive",
				class: "text-destructive hover:bg-destructive/10 hover:text-destructive",
			},
		],
		defaultVariants: {
			variant: "default",
			tone: "neutral",
			size: "default",
		},
	});

	export type ButtonVariant = VariantProps<typeof buttonVariants>["variant"];
	export type ButtonTone = VariantProps<typeof buttonVariants>["tone"];
	export type ButtonSize = VariantProps<typeof buttonVariants>["size"];

	export type ButtonProps = WithElementRef<HTMLButtonAttributes> &
		WithElementRef<HTMLAnchorAttributes> & {
			variant?: ButtonVariant;
			tone?: ButtonTone;
			size?: ButtonSize;
			/** Disables the button and shows a spinner without changing its width. */
			loading?: boolean;
		};
</script>

<script lang="ts">
	let {
		class: className,
		variant = "default",
		tone = "neutral",
		size = "default",
		ref = $bindable(null),
		href = undefined,
		type = "button",
		disabled,
		loading = false,
		children,
		...restProps
	}: ButtonProps = $props();
</script>

{#if href}
	<a
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, tone, size }), className)}
		href={disabled ? undefined : href}
		aria-disabled={disabled}
		role={disabled ? "link" : undefined}
		tabindex={disabled ? -1 : undefined}
		{...restProps}
	>
		{@render children?.()}
	</a>
{:else}
	<button
		bind:this={ref}
		data-slot="button"
		class={cn(buttonVariants({ variant, tone, size }), className)}
		{type}
		disabled={disabled || loading}
		aria-busy={loading || undefined}
		{...restProps}
	>
		{#if loading}
			<span class="invisible contents">{@render children?.()}</span>
			<Spinner class="absolute size-3.5" />
		{:else}
			{@render children?.()}
		{/if}
	</button>
{/if}
