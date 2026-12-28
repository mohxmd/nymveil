<script lang="ts" generics="Value extends string">
	import { Select as SelectPrimitive } from "bits-ui";
	import type { WithoutChildrenOrChild } from "#utils.js";
	import Content from "./select-content.svelte";
	import Item from "./select-item.svelte";
	import Trigger from "./select-trigger.svelte";
	import SelectValue from "./select-value.svelte";

	let {
		value = $bindable(),
		items,
		name,
		placeholder,
		disabled = false,
		onValueChange,
		...triggerProps
	}: Omit<WithoutChildrenOrChild<SelectPrimitive.TriggerProps>, "value" | "disabled"> & {
		value: Value;
		items: readonly { value: Value; label: string; disabled?: boolean }[];
		/** The name to send the value under in a form. */
		name?: string;
		placeholder?: string;
		disabled?: boolean;
		onValueChange?: (value: Value) => void;
		size?: "sm" | "default";
	} = $props();
</script>

<SelectPrimitive.Root
	type="single"
	items={[...items]}
	{name}
	{disabled}
	bind:value={() => value, (next) => (value = next as Value)}
	onValueChange={(next) => onValueChange?.(next as Value)}
>
	<Trigger {...triggerProps}>
		<SelectValue {placeholder} class="truncate" />
	</Trigger>
	<Content>
		{#each items as item (item.value)}
			<Item {...item} />
		{/each}
	</Content>
</SelectPrimitive.Root>
