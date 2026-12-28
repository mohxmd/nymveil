<script lang="ts">
  import * as SegmentedControl from "@nymveil/ui/segmented-control";

  // In an app, `active` comes from the address of the page.
  let view = $state("all");
</script>

<SegmentedControl.Root aria-label="Messages">
  <SegmentedControl.Item
    href="#segmented-control"
    active={view === "all"}
    onclick={() => (view = "all")}
  >
    All
  </SegmentedControl.Item>
  <SegmentedControl.Item
    href="#segmented-control"
    active={view === "unread"}
    onclick={() => (view = "unread")}
  >
    Unread
  </SegmentedControl.Item>
</SegmentedControl.Root>
