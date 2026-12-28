<script lang="ts">
  import CopyIcon from "@lucide/svelte/icons/copy";
  import PencilIcon from "@lucide/svelte/icons/pencil";
  import TrashIcon from "@lucide/svelte/icons/trash-2";
  import { buttonVariants } from "@nymveil/ui/button";
  import * as DropdownMenu from "@nymveil/ui/dropdown-menu";
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger class={buttonVariants({ variant: "outline" })}>Options</DropdownMenu.Trigger>
  <DropdownMenu.Content class="w-44">
    <DropdownMenu.Item><PencilIcon /> Rename</DropdownMenu.Item>
    <DropdownMenu.Item><CopyIcon /> Duplicate</DropdownMenu.Item>
    <DropdownMenu.Separator />
    <DropdownMenu.Item variant="destructive"><TrashIcon /> Delete</DropdownMenu.Item>
  </DropdownMenu.Content>
</DropdownMenu.Root>
