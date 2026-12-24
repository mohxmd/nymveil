import { Layout } from "../components/layout";
import { LinkButton } from "../components/link-button";
import { Paragraph } from "../components/paragraph";

export default function ResetPassword({ url }: { url: string }) {
  return (
    <Layout
      title="Reset your password"
      preview="Choose a new password within one hour."
      footer="If you didn't ask for this, ignore this email. Your password stays the same."
    >
      <Paragraph>Use this link to choose a new password. It works once, for one hour.</Paragraph>
      <LinkButton href={url}>Choose a new password</LinkButton>
    </Layout>
  );
}

ResetPassword.PreviewProps = { url: "https://nymveil.example/reset-password#token" };
