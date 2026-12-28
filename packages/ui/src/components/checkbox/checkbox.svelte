<script lang="ts">
	import { Checkbox as CheckboxPrimitive } from "bits-ui";
	import CheckIcon from '@lucide/svelte/icons/check';
	import MinusIcon from '@lucide/svelte/icons/minus';
	import ControlLabel from "#components/label/control-label.svelte";
	import { cn, type WithoutChildrenOrChild } from "#utils.js";

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		indeterminate = $bindable(false),
		class: className,
		label,
		description,
		"aria-labelledby": labelledBy,
		"aria-describedby": describedBy,
		...restProps
	}: WithoutChildrenOrChild<CheckboxPrimitive.RootProps> & {
		/** Shown beside the control, and part of what can be clicked. */
		label?: string;
		/** Shown under the label. */
		description?: string;
	} = $props();

	const id = $props.id();
</script>

{#snippet control()}
	<CheckboxPrimitive.Root
		bind:ref
		data-slot="checkbox"
		class={cn(
			"flex size-4 items-center justify-center rounded-sm bg-secondary contrast-more:inset-ring contrast-more:inset-ring-border transition-colors group-has-disabled/field:opacity-50 focus-visible:ring-2 focus-visible:ring-ring/60 aria-invalid:ring-2 aria-invalid:ring-destructive/60 data-checked:bg-primary data-checked:text-primary-foreground peer relative shrink-0 outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
			!label && className
		)}
		bind:checked
		bind:indeterminate
		aria-labelledby={label ? `${id}-label` : labelledBy}
		aria-describedby={[describedBy, label && description && `${id}-description`].filter(Boolean).join(" ") || undefined}
		{...restProps}
	>
		{#snippet children({ checked, indeterminate })}
			<div
				data-slot="checkbox-indicator"
				class="[&>svg]:size-3 grid place-content-center text-current transition-none"
			>
				{#if checked}
					<CheckIcon  />
				{:else if indeterminate}
					<MinusIcon  />
				{/if}
			</div>
		{/snippet}
	</CheckboxPrimitive.Root>
{/snippet}

{#if label}
	<ControlLabel {id} {label} {description} class={cn(className)}>{@render control()}</ControlLabel>
{:else}
	{@render control()}
{/if}
