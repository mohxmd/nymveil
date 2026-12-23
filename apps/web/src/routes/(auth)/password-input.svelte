<script lang="ts">
  import EyeIcon from "@lucide/svelte/icons/eye";
  import EyeOffIcon from "@lucide/svelte/icons/eye-off";
  import type { ComponentProps } from "svelte";

  import * as InputGroup from "#lib/components/ui/input-group/index.ts";

  let {
    value = $bindable(),
    ...props
  }: Omit<ComponentProps<typeof InputGroup.Input>, "type" | "files"> = $props();

  let visible = $state(false);
</script>

<InputGroup.Root class="h-9">
  <InputGroup.Input {...props} type={visible ? "text" : "password"} bind:value />
  <InputGroup.Addon align="inline-end">
    <InputGroup.Button
      size="icon-xs"
      aria-label="Show password"
      aria-pressed={visible}
      onclick={() => (visible = !visible)}
    >
      {#if visible}<EyeOffIcon />{:else}<EyeIcon />{/if}
    </InputGroup.Button>
  </InputGroup.Addon>
</InputGroup.Root>
