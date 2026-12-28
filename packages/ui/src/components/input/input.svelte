<script lang="ts">
	import { cn, type WithElementRef } from "#utils.js";
	import type { HTMLInputAttributes, HTMLInputTypeAttribute } from "svelte/elements";

	type InputType = Exclude<HTMLInputTypeAttribute, "file">;

	type Props = WithElementRef<
		Omit<HTMLInputAttributes, "type"> &
			({ type: "file"; files?: FileList } | { type?: InputType; files?: undefined })
	> & {
		/** `ghost` has no background until the pointer is over it, for text edited in place. */
		variant?: "default" | "ghost";
	};

	let {
		ref = $bindable(null),
		value = $bindable(),
		type,
		files = $bindable(),
		variant = "default",
		class: className,
		"data-slot": dataSlot = "input",
		...restProps
	}: Props = $props();

	const classes = $derived(
		cn(
			"h-9 rounded-md bg-secondary px-3 py-1 text-base text-foreground transition-colors file:h-6 file:text-base md:file:text-xs file:font-medium focus-visible:ring-2 focus-visible:ring-ring/60 aria-invalid:ring-2 aria-invalid:ring-destructive/60 md:h-8 md:text-xs w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 contrast-more:inset-ring contrast-more:inset-ring-border",
			variant === "ghost" && "bg-transparent hover:bg-interactive-hover/60",
			className
		)
	);
</script>

{#if type === "file"}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={classes}
		type="file"
		bind:files
		bind:value
		{...restProps}
	/>
{:else}
	<input
		bind:this={ref}
		data-slot={dataSlot}
		class={classes}
		{type}
		bind:value
		{...restProps}
	/>
{/if}
