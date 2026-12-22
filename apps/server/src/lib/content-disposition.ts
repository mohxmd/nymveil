const FALLBACK_FILENAME = "attachment";

/**
 * A `Content-Disposition: attachment` value for an untrusted filename. Control
 * characters, quotes, and path separators are removed so the name can neither break
 * the header nor point outside the download folder; `filename*` keeps Unicode names.
 */
export function attachmentDisposition(filename: string | null | undefined): string {
  const cleaned = (filename ?? "")
    .replace(/[\p{Cc}"\\/]/gu, "")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 200);
  const name = cleaned || FALLBACK_FILENAME;
  const ascii = name.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}
