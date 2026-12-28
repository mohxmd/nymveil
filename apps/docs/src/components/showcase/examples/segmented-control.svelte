<script lang="ts">
  import * as SegmentedControl from "@nymveil/ui/segmented-control";

  // In an app, `active` comes from the address of the page.
  let view = $state("all");
  let period = $state("week");
</script>

<div class="grid justify-items-center gap-4">
  <!-- Links, when each view has its own address. -->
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

  <!-- A value, on the page or in a form. -->
  <SegmentedControl.Picker aria-label="Period" bind:value={period}>
    <SegmentedControl.Option value="day">Day</SegmentedControl.Option>
    <SegmentedControl.Option value="week">Week</SegmentedControl.Option>
    <SegmentedControl.Option value="month">Month</SegmentedControl.Option>
  </SegmentedControl.Picker>
</div>
