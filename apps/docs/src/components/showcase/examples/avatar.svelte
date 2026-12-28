<script lang="ts">
  import * as Avatar from "@nymveil/ui/avatar";
</script>

<div class="flex items-center gap-3">
  <Avatar.Root size="sm"><Avatar.Fallback>A</Avatar.Fallback></Avatar.Root>
  <Avatar.Root><Avatar.Fallback>SK</Avatar.Fallback></Avatar.Root>
  <!-- For a picture, add <Avatar.Image src alt />. The initials show until it loads. -->
  <Avatar.Root size="lg"><Avatar.Fallback>MO</Avatar.Fallback></Avatar.Root>
</div>
