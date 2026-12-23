const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

/** "5 minutes ago" or "in 3 days". Unlike a date, it is the same on the server and in any time zone. */
export function relativeTime(date: string): string {
  const minutes = Math.round((Date.parse(date) - Date.now()) / 60_000);
  if (Math.abs(minutes) < 60) return format.format(minutes, "minute");
  const hours = Math.round(minutes / 60);
  if (Math.abs(hours) < 24) return format.format(hours, "hour");
  return format.format(Math.round(hours / 24), "day");
}
