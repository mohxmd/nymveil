<script lang="ts">
  import { ChangeBadge } from "@nymveil/ui/change-badge";
</script>

<dl class="grid grid-cols-[auto_auto] items-center gap-x-6 gap-y-2 text-sm">
  <dt>Visits</dt>
  <dd><ChangeBadge value={12.4} /></dd>
  <dt>Sales</dt>
  <dd><ChangeBadge value={-5} /></dd>
  <dt>Errors</dt>
  <dd><ChangeBadge value={-30} lowerIsBetter /></dd>
  <dt>Refunds</dt>
  <dd><ChangeBadge value={0} /></dd>
</dl>
