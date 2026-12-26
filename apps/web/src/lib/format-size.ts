const units = ["B", "KB", "MB", "GB"];

/** "812 B", "3.4 MB". Whole numbers have no decimals. */
export function formatSize(bytes: number): string {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${Number(value.toFixed(unit > 1 ? 1 : 0))} ${units[unit]}`;
}
