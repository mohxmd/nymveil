<script lang="ts" module>
  interface Turnstile {
    render(container: HTMLElement, options: Record<string, unknown>): string;
    reset(widgetId: string): void;
    remove(widgetId: string): void;
  }

  const scriptUrl = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  let loading: Promise<Turnstile> | undefined;

  function load(): Promise<Turnstile> {
    loading ??= new Promise<Turnstile>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = scriptUrl;
      script.onload = () => resolve((window as unknown as { turnstile: Turnstile }).turnstile);
      script.onerror = () => {
        loading = undefined;
        script.remove();
        reject(new Error("Turnstile didn't load."));
      };
      document.head.appendChild(script);
    });
    return loading;
  }
</script>

<script lang="ts">
  import { mode } from "mode-watcher";
  import type { Attachment } from "svelte/attachments";

  interface Props {
    siteKey: string;
    /** Name of the form field that carries the token. */
    name: string;
    /** Whether the form can be sent. */
    passed?: boolean;
  }

  let { siteKey, name, passed = $bindable(false) }: Props = $props();

  let failed = $state(false);
  let resetWidget: (() => void) | undefined;

  /** A token works once, so each attempt needs a new one. */
  export function reset() {
    passed = false;
    resetWidget?.();
  }

  const widget: Attachment<HTMLElement> = (container) => {
    let removed = false;
    let remove: (() => void) | undefined;
    const settle = (result: { passed: boolean; failed: boolean }) => {
      if (!removed) ({ passed, failed } = result);
    };

    load().then(
      (turnstile) => {
        if (removed) return;
        const id = turnstile.render(container, {
          sitekey: siteKey,
          theme: mode.current ?? "auto",
          appearance: "interaction-only",
          // The flexible one is at least 300px wide, which overflows small phones.
          size: container.clientWidth < 300 ? "compact" : "flexible",
          "response-field-name": name,
          callback: () => settle({ passed: true, failed: false }),
          "expired-callback": () => settle({ passed: false, failed: false }),
          "error-callback": () => settle({ passed: false, failed: true }),
        });
        resetWidget = () => turnstile.reset(id);
        remove = () => turnstile.remove(id);
      },
      () => settle({ passed: false, failed: true }),
    );

    return () => {
      removed = true;
      resetWidget = undefined;
      remove?.();
    };
  };
</script>

<div>
  <div {@attach widget}></div>
  <p role="status" class="text-xs text-destructive">
    {#if failed}
      We couldn't check that you're not a bot. Turn off your ad blocker for this page, then
      reload it.
    {/if}
  </p>
  <noscript>
    <p class="text-xs text-destructive">Turn on JavaScript to create an account.</p>
  </noscript>
</div>
