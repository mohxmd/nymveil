// C0 controls and DEL, except tab (0x09), line feed (0x0a) and carriage return (0x0d).
// eslint-disable-next-line no-control-regex
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/** Normalizes newlines and whitespace and strips control characters; empty results become `null`. */
export function normalizeText(value: string | undefined | null): string | null {
  if (!value) {
    return null;
  }

  const normalized = value
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .replace(CONTROL_CHARACTERS, "");

  return normalized || null;
}
