<script lang="ts">
  import { page } from "$app/state";
  import { Separator } from "#lib/components/ui/separator/index.ts";
  import * as Sidebar from "#lib/components/ui/sidebar/index.ts";

  import type { LayoutProps } from "./$types";

  import AppSidebar from "./components/app-sidebar.svelte";
  import { navigation, settings } from "./navigation";

  let { data, children }: LayoutProps = $props();

  const title = $derived(
    [...navigation, settings].find((item) => page.url.pathname.startsWith(item.href))?.title ?? "Nymveil",
  );
</script>

<svelte:head>
  <title>{title} · Nymveil</title>
</svelte:head>

<Sidebar.Provider open={data.sidebarOpen}>
  <AppSidebar user={data.user} />
  <Sidebar.Inset>
    <header class="flex h-14 shrink-0 items-center gap-2 border-b px-4">
      <Sidebar.Trigger class="-ml-1" />
      <Separator orientation="vertical" class="mr-2 h-4!" />
      <h1 class="text-sm font-medium">{title}</h1>
    </header>
    {@render children()}
  </Sidebar.Inset>
</Sidebar.Provider>
