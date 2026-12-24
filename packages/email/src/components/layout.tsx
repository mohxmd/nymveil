import type { ReactNode } from "react";
import { Body, Container, Head, Heading, Html, Preview, Text } from "react-email";

import { colors } from "./colors";

interface LayoutProps {
  title: string;
  /** The line inboxes show next to the subject. */
  preview: string;
  /** Small print, such as what to do when the email wasn't expected. */
  footer: string;
  children: ReactNode;
}

export function Layout({ title, preview, footer, children }: LayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body
        style={{
          margin: 0,
          padding: "32px 16px",
          backgroundColor: colors.background,
          color: colors.foreground,
          fontFamily: "Geist, system-ui, 'Segoe UI', Helvetica, Arial, sans-serif",
        }}
      >
        <Container
          style={{
            maxWidth: 440,
            padding: 32,
            backgroundColor: colors.card,
            border: `1px solid ${colors.border}`,
            borderRadius: 8,
          }}
        >
          <Heading style={{ margin: "0 0 12px", fontSize: 18, lineHeight: "24px" }}>
            {title}
          </Heading>
          {children}
          <Text
            style={{
              margin: "24px 0 0",
              color: colors.mutedForeground,
              fontSize: 12,
              lineHeight: "18px",
            }}
          >
            {footer}
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
