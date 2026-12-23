<script lang="ts">
  import { Badge } from "#lib/components/ui/badge/index.ts";
</script>

<div class="w-full max-w-md">
  <div
    class="mx-10 flex items-center justify-between gap-3 rounded-t-xl bg-card/75 px-4 pt-3 pb-4 text-card-foreground backdrop-blur-md"
  >
    <span class="truncate font-mono text-xs line-through opacity-70">newsletter-p9m4@yourdomain.com</span>
    <Badge variant="destructive">Torched</Badge>
  </div>

  <div
    class="mx-5 -mt-1 flex items-center justify-between gap-3 rounded-t-xl bg-card/90 px-4 pt-3 pb-4 text-card-foreground backdrop-blur-md"
  >
    <span class="truncate font-mono text-xs">signup-agent-a2q8@yourdomain.com</span>
    <Badge variant="secondary">Agent</Badge>
  </div>

  <div class="relative -mt-1 grid gap-5 rounded-xl bg-card p-5 text-card-foreground shadow-2xl">
    <div class="flex items-center justify-between gap-3">
      <span class="truncate font-mono text-sm">github-k7x2@yourdomain.com</span>
      <Badge variant="outline">Active</Badge>
    </div>
    <div class="grid gap-1 border-t pt-5">
      <div class="flex justify-between text-sm">
        <span class="font-medium">GitHub</span>
        <span class="text-muted-foreground">now</span>
      </div>
      <p class="text-sm text-muted-foreground">Your verification code</p>
    </div>
    <p class="rounded-lg bg-muted py-4 text-center font-mono text-3xl tracking-[0.3em]">481920</p>
  </div>
</div>
