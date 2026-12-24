<script lang="ts">
  import { page } from "$app/state";
  import * as Sidebar from "@nymveil/ui/sidebar";

  import type { LayoutProps } from "./$types";

  import AppSidebar from "./components/app-sidebar.svelte";
  import { navigation, settingsNavigation } from "./navigation";

  let { data, children }: LayoutProps = $props();

  const title = $derived(
    [...navigation, ...settingsNavigation]
      .flatMap(({ items }) => items)
      .find(({ href }) => page.url.pathname.startsWith(href))?.title ?? "Nymveil",
  );
</script>

<svelte:head>
  <title>{title} · Nymveil</title>
</svelte:head>

<Sidebar.Provider open={data.sidebarOpen}>
  <AppSidebar user={data.user} closedGroups={data.closedGroups} />
  <Sidebar.Inset>
    <header
      class="sticky top-0 z-10 flex h-12 shrink-0 items-center border-b border-sidebar-border/60 bg-sidebar"
    >
      <div class="grid h-full w-12 place-items-center border-r border-sidebar-border/60">
        <Sidebar.Trigger />
      </div>
      <h1 class="px-3 text-sm font-semibold">{title}</h1>
    </header>
    {@render children()}
  </Sidebar.Inset>
</Sidebar.Provider>
