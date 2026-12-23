const filters = ["identity", "unread", "q", "cursor"] as const;

type Filters = Partial<Record<(typeof filters)[number], string | null>>;

/** Link to the list, or to a message in it, keeping the filters in `url` unless `changes` sets them. */
export function inboxHref(
  url: { searchParams: Pick<URLSearchParams, "get"> },
  messageId?: string,
  changes: Filters = {},
): string {
  const params = new URLSearchParams();
  for (const name of filters) {
    const value = name in changes ? changes[name] : url.searchParams.get(name);
    if (value) params.set(name, value);
  }

  const path = messageId ? `/inbox/${encodeURIComponent(messageId)}` : "/inbox";
  return params.size > 0 ? `${path}?${params}` : path;
}
