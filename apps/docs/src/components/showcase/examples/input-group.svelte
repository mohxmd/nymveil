<script lang="ts">
  import SearchIcon from "@lucide/svelte/icons/search";
  import * as InputGroup from "@nymveil/ui/input-group";
</script>

<div class="grid w-full max-w-sm gap-3">
  <InputGroup.Root>
    <InputGroup.Addon><SearchIcon aria-hidden="true" /></InputGroup.Addon>
    <InputGroup.Input placeholder="Search" aria-label="Search" />
  </InputGroup.Root>
  <InputGroup.Root>
    <InputGroup.Input placeholder="hello" aria-label="Name before the @" />
    <InputGroup.Addon align="inline-end">
      <InputGroup.Text>@example.com</InputGroup.Text>
    </InputGroup.Addon>
  </InputGroup.Root>
  <InputGroup.Root>
    <InputGroup.Input placeholder="Discount code" aria-label="Discount code" />
    <InputGroup.Addon align="inline-end">
      <InputGroup.Button>Apply</InputGroup.Button>
    </InputGroup.Addon>
  </InputGroup.Root>
</div>
