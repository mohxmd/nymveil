<script lang="ts">
  import BotIcon from "@lucide/svelte/icons/bot";
  import WrenchIcon from "@lucide/svelte/icons/wrench";
  import { Badge } from "@nymveil/ui/badge";
  import { onMount } from "svelte";
  import { prefersReducedMotion } from "svelte/motion";

  const steps = ["Create an address", "Read the code", "Let it expire"];
  const lastStep = steps.length - 1;
  const address = "bookshop-k7x2@yourdomain.com";

  let step = $state(0);
  let timer: ReturnType<typeof setInterval> | undefined;

  // Plays once and stops, so nothing keeps moving while people read.
  onMount(() => {
    if (prefersReducedMotion.current) {
      step = lastStep;
      return;
    }
    timer = setInterval(() => {
      step += 1;
      if (step === lastStep) clearInterval(timer);
    }, 3500);
    return () => clearInterval(timer);
  });

  function show(index: number) {
    clearInterval(timer);
    step = index;
  }

  // Later steps keep their space, so the demo never changes height.
  const from = (index: number) => [
    "transition-opacity duration-200 motion-reduce:transition-none",
    step < index && "invisible opacity-0",
  ];
</script>

{#snippet toolCall(name: string, result: string)}
  <div class="flex items-start gap-2.5 rounded-md border bg-muted px-3 py-2.5 font-mono text-xs">
    <WrenchIcon class="mt-0.5 size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
    <div class="min-w-0">
      <p>{name}</p>
      <p class="truncate text-muted-foreground">{result}</p>
    </div>
  </div>
{/snippet}

<div class="flex justify-center">
  <div
    class="relative grid grid-cols-3 rounded-t-lg border-b bg-background"
    role="group"
    aria-label="Demo steps"
  >
    {#each steps as title, index (title)}
      <button
        type="button"
        aria-current={step === index ? "step" : undefined}
        onclick={() => show(index)}
        class={[
          "rounded-t-lg px-2.5 py-2.5 text-xs font-medium whitespace-nowrap transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset sm:px-6 sm:py-3.5 sm:text-base",
          step === index ? "text-foreground" : "text-muted-foreground hover:text-foreground",
        ]}
      >
        {title}
      </button>
    {/each}
    <span
      class="absolute bottom-0 left-0 h-0.5 w-1/3 bg-foreground transition-transform duration-300 ease-out motion-reduce:transition-none"
      style:transform="translateX({step * 100}%)"
    ></span>
  </div>
</div>

<div class="rounded-sm border border-border/50 bg-card p-1.5 text-card-foreground shadow-2xl sm:p-2">
  <div class="grid grid-cols-1 overflow-hidden rounded border bg-background md:grid-cols-2 lg:min-h-105">
    <div class="grid grid-cols-1 content-start gap-4 p-4 text-sm sm:p-6 lg:p-8">
      <p class="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <BotIcon class="size-4" aria-hidden="true" />
        Your agent
      </p>

      <p class="justify-self-end rounded-lg bg-secondary px-3 py-2">Open an account at the bookshop.</p>
      {@render toolCall("create_identity", address)}

      <div class={["grid grid-cols-1 gap-4", from(1)]}>
        <p>I filled in the form with a new address. Waiting for the code.</p>
        {@render toolCall("get_verification_code", "481920")}
      </div>

      <p class={from(2)}>Done, your account is ready. The address turns itself off tomorrow.</p>
    </div>

    <div class="grid grid-cols-1 content-start gap-4 border-t bg-muted/50 p-4 text-sm sm:p-6 md:border-t-0 lg:p-8 md:border-l">
      <p class="text-xs font-medium text-muted-foreground">Nymveil</p>

      <div class="grid grid-cols-1 gap-3 rounded-lg border border-border/60 bg-card p-4">
        <div class="flex items-center justify-between gap-3">
          <span class="truncate font-mono text-xs sm:text-sm">{address}</span>
          {#if step === lastStep}
            <Badge variant="outline">Expired</Badge>
          {:else}
            <Badge variant="success">Active</Badge>
          {/if}
        </div>
        <p class="text-xs text-muted-foreground">
          Created by Claude · {step === lastStep ? "Stopped receiving mail" : "Expires in 24 hours"}
        </p>
      </div>

      <div class={["grid grid-cols-1 gap-4 rounded-lg border border-border/60 bg-card p-4", from(1)]}>
        <div class="flex justify-between gap-3">
          <div>
            <p class="font-medium">Bookshop</p>
            <p class="text-muted-foreground">Your verification code</p>
          </div>
          <span class="text-xs text-muted-foreground">{step === lastStep ? "yesterday" : "now"}</span>
        </div>
        <p class="rounded-md bg-muted py-3 text-center font-mono text-2xl tracking-[0.3em]">481920</p>
      </div>
    </div>
  </div>
</div>
