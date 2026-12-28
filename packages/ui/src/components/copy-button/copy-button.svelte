<script lang="ts">
	import CopyIcon from "@lucide/svelte/icons/copy";
	import { toast } from "svelte-sonner";

	import { Button } from "#components/button/index.js";

	let {
		value,
		label,
	}: {
		value: string;
		/** What gets copied, such as "Address". */
		label: string;
	} = $props();

	async function copy() {
		try {
			await navigator.clipboard.writeText(value);
			toast.success(`${label} copied.`);
		} catch {
			toast.error("Could not copy. Select the text instead.");
		}
	}
</script>

<Button variant="ghost" size="icon-sm" aria-label={`Copy ${label.toLowerCase()}`} onclick={copy}>
	<CopyIcon />
</Button>
