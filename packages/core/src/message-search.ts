/** What a search asks for. Every condition must match. */
export interface MessageSearch {
  words: string[];
  from: string[];
  to: string[];
  subject: string[];
  unread: boolean | null;
  hasAttachment: boolean;
  /** Received at or after this time. */
  after: Date | null;
  /** Received before this time. */
  before: Date | null;
}

const TERM = /(?:([a-z]+):)?(?:"([^"]*)"|(\S+))/gi;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function parseUtcDate(value: string): Date | null {
  if (!DATE.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  // JavaScript turns February 30 into March 2 instead of rejecting it.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? date : null;
}

/**
 * Reads `from:`, `to:`, `subject:`, `is:read`, `is:unread`, `has:attachment`, `after:` and
 * `before:` (UTC dates) out of a search. Quotes keep words together. Anything else, such
 * as an unknown filter or a bad date, is searched for as typed.
 */
export function parseMessageSearch(input: string): MessageSearch {
  const search: MessageSearch = {
    words: [],
    from: [],
    to: [],
    subject: [],
    unread: null,
    hasAttachment: false,
    after: null,
    before: null,
  };

  function applyFilter(name: string, value: string): boolean {
    switch (name) {
      case "from":
      case "to":
      case "subject":
        search[name].push(value);
        return true;
      case "is":
        if (!/^(un)?read$/i.test(value)) return false;
        search.unread = value.toLowerCase() === "unread";
        return true;
      case "has":
        if (!/^attachments?$/i.test(value)) return false;
        search.hasAttachment = true;
        return true;
      case "after":
      case "before": {
        const date = parseUtcDate(value);
        if (!date) return false;
        search[name] = date;
        return true;
      }
      default:
        return false;
    }
  }

  for (const [term, name, quoted, plain] of input.matchAll(TERM)) {
    const value = (quoted ?? plain ?? "").trim();
    if (name && value && applyFilter(name.toLowerCase(), value)) continue;
    const word = name ? term : value;
    if (word) search.words.push(word);
  }
  return search;
}
