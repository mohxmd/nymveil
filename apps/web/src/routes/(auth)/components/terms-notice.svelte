<script lang="ts">
  let { siteUrl }: { siteUrl: string } = $props();
</script>

<p class="text-center text-xs text-balance text-muted-foreground">
  By creating an account, you agree to the
  <a href={new URL("/terms", siteUrl).href} class="underline hover:text-foreground">terms</a>
  and
  <a href={new URL("/privacy", siteUrl).href} class="underline hover:text-foreground">privacy policy</a>.
</p>
