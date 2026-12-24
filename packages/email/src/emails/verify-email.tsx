import { Layout } from "../components/layout";
import { LinkButton } from "../components/link-button";
import { Paragraph } from "../components/paragraph";

export default function VerifyEmail({ url }: { url: string }) {
  return (
    <Layout
      title="Confirm your email"
      preview="Confirm that this address is yours."
      footer="If you didn't create a Nymveil account, ignore this email."
    >
      <Paragraph>
        Open this link where you're signed in to Nymveil. It works for one hour.
      </Paragraph>
      <LinkButton href={url}>Confirm email</LinkButton>
    </Layout>
  );
}

VerifyEmail.PreviewProps = {
  url: "https://nymveil.example/api/auth/verify-email?token=token&callbackURL=/email-verified",
};
