export async function copyFromButton(button: HTMLElement, getText: () => Promise<string>) {
  try {
    await navigator.clipboard.writeText(await getText());
  } catch {
    return;
  }

  button.dataset.copied = "";
  setTimeout(() => delete button.dataset.copied, 2000);
}
