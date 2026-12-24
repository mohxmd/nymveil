import { Button } from "react-email";

import { colors } from "./colors";

export function LinkButton({ href, children }: { href: string; children: string }) {
  return (
    <Button
      href={href}
      style={{
        padding: "10px 16px",
        backgroundColor: colors.primary,
        borderRadius: 6,
        color: colors.primaryForeground,
        fontSize: 14,
        fontWeight: 600,
      }}
    >
      {children}
    </Button>
  );
}
