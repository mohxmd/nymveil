export const dashboardPlaceholder = "https://app.example.com";

/** Shown in the legal pages. Change these if you host your own. */
export const operator = {
  OPERATOR_NAME: "Mohammed",
  OPERATOR_COUNTRY: "India",
  OPERATOR_EMAIL: "hello@nymveil.app",
};

export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (filled, [placeholder, value]) => (value ? filled.replaceAll(placeholder, value) : filled),
    text,
  );
}
