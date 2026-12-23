<script lang="ts">
  import VenetianMaskIcon from "@lucide/svelte/icons/venetian-mask";

  import ModeToggle from "#lib/components/mode-toggle.svelte";

  import type { LayoutProps } from "./$types";

  import IdentityCards from "./identity-cards.svelte";
  import veil from "./veil.webp";

  let { children }: LayoutProps = $props();
</script>

<div class="grid min-h-svh lg:grid-cols-2">
  <div class="relative grid place-items-center px-6 py-20">
    <div class="absolute top-4 right-4"><ModeToggle /></div>

    <main class="grid w-full max-w-sm gap-6">
      <div
        class="grid size-10 place-items-center justify-self-center rounded-xl bg-primary text-primary-foreground"
      >
        <VenetianMaskIcon class="size-5" aria-hidden="true" />
      </div>
      {@render children()}
    </main>
  </div>

  <!-- A background image, so phones that hide this panel never download it. -->
  <div class="hidden p-3 lg:block" aria-hidden="true">
    <div
      class="grid h-full place-items-center rounded-2xl bg-cover bg-center px-8"
      style:background-image="url('{veil}')"
    >
      <IdentityCards />
    </div>
  </div>
</div>
