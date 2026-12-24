export async function copyFromButton(button: HTMLElement, text: string | Promise<string>) {
  // Safari refuses to copy after an await, so the clipboard gets the promise itself.
  const blob = Promise.resolve(text).then((value) => new Blob([value], { type: "text/plain" }));

  try {
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
  } catch {
    return;
  }

  button.dataset.copied = "";
  setTimeout(() => delete button.dataset.copied, 2000);
}
