<script lang="ts">
  let { html }: { html: string } = $props();

  // The API already sanitized the HTML. The sandbox and this policy stop scripts, forms,
  // and remote loads even if it missed something.
  const policy =
    "default-src 'none'; img-src data:; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";

  // Email is designed for a white page, so it stays light in dark mode.
  const head = `<!doctype html>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${policy}">
<meta name="referrer" content="no-referrer">
<meta name="color-scheme" content="light">
<style>body { margin: 16px; font: 14px/1.6 system-ui, sans-serif; overflow-wrap: anywhere; } img { max-width: 100%; }</style>
`;
</script>

<!-- No `allow-scripts` or `allow-same-origin`. Popups let links open in a normal tab. -->
<iframe
  title="Message content"
  sandbox="allow-popups allow-popups-to-escape-sandbox"
  referrerpolicy="no-referrer"
  srcdoc={head + html}
  class="min-h-96 w-full flex-1 rounded-lg border"
></iframe>
