import { Text } from "react-email";

export function Paragraph({ children }: { children: string }) {
  return <Text style={{ margin: "0 0 24px", fontSize: 14, lineHeight: "21px" }}>{children}</Text>;
}
