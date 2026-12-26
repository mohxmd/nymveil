/** The dashboard's address as written in the guides. */
export const dashboardPlaceholder = "https://app.example.com";

/** Who runs the hosted service, as written in the legal pages. */
export const operator = {
  OPERATOR_NAME: "",
  OPERATOR_COUNTRY: "",
  OPERATOR_EMAIL: "",
};

/** Puts in the real values. Empty ones leave the placeholder. */
export function fillPlaceholders(text: string, values: Record<string, string>): string {
  return Object.entries(values).reduce(
    (filled, [placeholder, value]) => (value ? filled.replaceAll(placeholder, value) : filled),
    text,
  );
}
