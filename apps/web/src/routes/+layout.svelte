<script lang="ts">
  import "../app.css";
  import { ModeWatcher } from "mode-watcher";

  import { Toaster } from "#lib/components/ui/sonner/index.ts";

  import type { LayoutProps } from "./$types";

  let { children }: LayoutProps = $props();
</script>

<!-- The content security policy blocks its inline script, so app.html has one with a nonce. -->
<ModeWatcher disableHeadScriptInjection />
<Toaster />

{@render children()}
