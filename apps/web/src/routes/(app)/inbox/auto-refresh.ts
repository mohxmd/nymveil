import { invalidate } from "$app/navigation";
import { navigating } from "$app/state";

const interval = 15_000;

/**
 * Reloads the list when mail arrives, while the tab is visible. Returns a function that stops it.
 *
 * It asks the API first because a failed `invalidate` replaces the page with an error, so a
 * dropped connection would close the message being read.
 */
export function refreshOnNewMail() {
  let latest: string | undefined;

  async function check() {
    if (document.hidden) return;
    try {
      // The newest message and the unread count.
      const response = await fetch("/api/messages?limit=1", { cache: "no-store" });
      if (!response.ok) return;

      const current = await response.text();
      // `invalidate` would cancel a navigation in progress. The next check catches up.
      if (current === latest || navigating.to) return;
      latest = current;
      await invalidate("inbox:messages");
    } catch {
      // Offline: try again at the next check.
    }
  }

  const timer = setInterval(check, interval);
  document.addEventListener("visibilitychange", check);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", check);
  };
}
