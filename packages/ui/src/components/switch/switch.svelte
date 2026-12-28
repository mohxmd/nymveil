<script lang="ts">
	import { Switch as SwitchPrimitive } from "bits-ui";
	import ControlLabel from "#components/label/control-label.svelte";
	import { cn, type WithoutChildrenOrChild } from "#utils.js";

	let {
		ref = $bindable(null),
		class: className,
		label,
		description,
		"aria-labelledby": labelledBy,
		"aria-describedby": describedBy,
		checked = $bindable(false),
		size = "default",
		...restProps
	}: WithoutChildrenOrChild<SwitchPrimitive.RootProps> & {
		size?: "sm" | "default";
		/** Shown beside the control, and part of what can be clicked. */
		label?: string;
		/** Shown under the label. */
		description?: string;
	} = $props();

	const id = $props.id();
</script>

{#snippet control()}
	<SwitchPrimitive.Root
		bind:ref
		bind:checked
		data-slot="switch"
		data-size={size}
		class={cn(
			"shrink-0 rounded-full contrast-more:inset-ring contrast-more:inset-ring-border focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-invalid:ring-2 aria-invalid:ring-destructive/60 data-[size=default]:h-5 data-[size=default]:w-9 data-[size=default]:p-0.5 data-[size=sm]:p-px data-[size=sm]:h-[14px] data-[size=sm]:w-[24px] data-checked:bg-primary data-unchecked:bg-input peer group/switch relative inline-flex items-center transition-colors duration-200 ease-expo-out motion-reduce:transition-none outline-none after:absolute after:-inset-x-3 after:-inset-y-2 data-disabled:cursor-not-allowed data-disabled:opacity-50",
			!label && className
		)}
		aria-labelledby={label ? `${id}-label` : labelledBy}
		aria-describedby={[describedBy, label && description && `${id}-description`].filter(Boolean).join(" ") || undefined}
		{...restProps}
	>
		<SwitchPrimitive.Thumb
			data-slot="switch-thumb"
			class="rounded-full bg-foreground shadow-thumb group-data-[size=default]/switch:size-4 group-data-[size=sm]/switch:size-3 group-data-[size=default]/switch:data-checked:translate-x-4 group-data-[size=sm]/switch:data-checked:translate-x-[calc(100%-2px)] data-checked:bg-primary-foreground group-data-[size=default]/switch:data-unchecked:translate-x-0 group-data-[size=sm]/switch:data-unchecked:translate-x-0 pointer-events-none block ring-0 transition-transform duration-200 ease-expo-out group-active/switch:scale-95 motion-reduce:transition-none rtl:data-[state=checked]:translate-x-[calc(-100%)]"
		/>
	</SwitchPrimitive.Root>
{/snippet}

{#if label}
	<ControlLabel {id} {label} {description} class={cn(className)}>{@render control()}</ControlLabel>
{:else}
	{@render control()}
{/if}
