import { useState } from "react";
import { Redirect, router } from "expo-router";
import { ApiRequestError } from "../../src/api/client";
import { AuthScreen } from "../../src/components/auth-screen";
import { Button } from "../../src/components/button";
import { Notice } from "../../src/components/notice";
import { TextLink } from "../../src/components/legal-links";
import { ConsentChecks } from "../../src/components/consent-checks";
import { RolePicker } from "../../src/components/role-picker";
import { createSubmitLock } from "../../src/lib/submit-lock";
import { useAuth } from "../../src/services/auth-context";
import type { SignupInput } from "../../src/types/auth";

const submitLock = createSubmitLock();
const ROLES: { id: SignupInput["role"]; label: string }[] = [
  { id: "DRIVER", label: "Seeker" },
  { id: "HOST", label: "Keeper" },
  { id: "BOTH", label: "Both" },
];

export default function GoogleRoleScreen() {
  const { state, completeGoogle, cancelChallenge } = useAuth();
  const [role, setRole] = useState<SignupInput["role"]>("DRIVER");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (state.status === "signed-in") return <Redirect href="/(app)" />;
  if (state.status !== "google-role") return <Redirect href="/(auth)/login" />;

  async function onSubmit() {
    if (!acceptTerms || !acceptPrivacy) {
      setError("Accept the Terms & Conditions and acknowledge the Privacy Policy.");
      return;
    }
    setError(null);
    await submitLock(async () => {
      setLoading(true);
      try {
        await completeGoogle(role, { acceptTerms, acceptPrivacy });
        router.replace("/(app)");
      } catch (err) {
        setError(err instanceof ApiRequestError ? err.message : "Google sign-in could not be finished.");
      } finally {
        setLoading(false);
      }
    });
  }

  return (
    <AuthScreen title="Choose your account" copy={`Finish Google sign-in for ${state.registration.maskedEmail}.`}>
      <Notice message={error} />
      <RolePicker value={role} options={ROLES} onChange={setRole} />
      <ConsentChecks terms={acceptTerms} privacy={acceptPrivacy} onTerms={setAcceptTerms} onPrivacy={setAcceptPrivacy} />
      <Button label="Continue" loading={loading} onPress={() => void onSubmit()} />
      <TextLink
        label="Cancel"
        onPress={() => {
          cancelChallenge();
          router.replace("/(auth)/login");
        }}
      />
    </AuthScreen>
  );
}

