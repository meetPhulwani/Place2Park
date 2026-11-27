import { useMemo, useState } from "react";
import { router } from "expo-router";
import { ApiRequestError } from "../../src/api/client";
import { AuthScreen } from "../../src/components/auth-screen";
import { Button } from "../../src/components/button";
import { Field } from "../../src/components/field";
import { TextLink } from "../../src/components/legal-links";
import { ConsentChecks } from "../../src/components/consent-checks";
import { Notice } from "../../src/components/notice";
import { PasswordRequirements } from "../../src/components/password-requirements";
import { RolePicker } from "../../src/components/role-picker";
import { normalizeIndianMobile, signupIssues, signupPasswordsReady } from "../../src/lib/account-rules";
import { createSubmitLock } from "../../src/lib/submit-lock";
import { loginFailureMessage } from "../../src/lib/user-facing-errors";
import { useAuth } from "../../src/services/auth-context";
import type { SignupInput } from "../../src/types/auth";

const submitLock = createSubmitLock();
const ROLES: { id: SignupInput["role"]; label: string }[] = [
  { id: "DRIVER", label: "Seeker" },
  { id: "HOST", label: "Keeper" },
  { id: "BOTH", label: "Both" },
];

export default function SignupScreen() {
  const { signup } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<SignupInput["role"]>("DRIVER");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [acceptPrivacy, setAcceptPrivacy] = useState(false);
  const [errors, setErrors] = useState<
    Partial<Record<"name" | "email" | "phone" | "password" | "confirmPassword", string | null>>
  >({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const passwordsReady = useMemo(() => signupPasswordsReady(password, confirmPassword), [password, confirmPassword]);
  const confirmHint =
    confirmPassword.length > 0 && password !== confirmPassword ? "Passwords do not match." : errors.confirmPassword ?? null;

  function clearFieldError(field: keyof typeof errors) {
    setErrors((current) => (current[field] ? { ...current, [field]: null } : current));
  }

  async function onSubmit() {
    const issues = signupIssues({ name, email, password, confirmPassword, phone, acceptTerms, acceptPrivacy });
    setErrors(issues);
    setError(issues.acceptTerms || issues.acceptPrivacy ? "Accept the Terms & Conditions and acknowledge the Privacy Policy." : null);
    if (
      issues.name ||
      issues.email ||
      issues.password ||
      issues.confirmPassword ||
      issues.phone ||
      issues.acceptTerms ||
      issues.acceptPrivacy
    ) {
      return;
    }
    const mobile = normalizeIndianMobile(phone);
    if (!mobile) return;
    await submitLock(async () => {
      setLoading(true);
      try {
        await signup({ name: name.trim(), email: email.trim(), password, phone: mobile, role, acceptTerms, acceptPrivacy });
        router.replace("/(auth)/verify-email");
      } catch (err) {
        if (err instanceof ApiRequestError) {
          setErrors({
            name: err.fieldErrors.name ?? null,
            email: err.fieldErrors.email ?? null,
            phone: err.fieldErrors.phone ?? null,
            password: err.fieldErrors.password ?? null,
            confirmPassword: null,
          });
        }
        setError(loginFailureMessage(err));
      } finally {
        setLoading(false);
      }
    });
  }

  return (
    <AuthScreen title="Create account" copy="Use the same Place2Park account as the website. We will email a code before the account is opened.">
      <Notice message={error} />
      <Field label="Name" value={name} onChangeText={setName} autoComplete="name" error={errors.name} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        inputMode="email"
        error={errors.email}
      />
      <Field
        label="Mobile"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        error={errors.phone}
      />
      <Field
        label="Password"
        value={password}
        onChangeText={(value) => {
          setPassword(value);
          clearFieldError("password");
          if (confirmPassword.length > 0) clearFieldError("confirmPassword");
        }}
        secureTextEntry
        passwordToggle
        autoComplete="new-password"
        textContentType="newPassword"
        error={errors.password}
      />
      <PasswordRequirements password={password} />
      <Field
        label="Confirm password"
        value={confirmPassword}
        onChangeText={(value) => {
          setConfirmPassword(value);
          clearFieldError("confirmPassword");
        }}
        secureTextEntry
        passwordToggle
        autoComplete="new-password"
        textContentType="newPassword"
        error={confirmHint}
      />
      <RolePicker value={role} options={ROLES} onChange={setRole} />
      <ConsentChecks terms={acceptTerms} privacy={acceptPrivacy} onTerms={setAcceptTerms} onPrivacy={setAcceptPrivacy} />
      <Button
        label="Create account"
        loading={loading}
        disabled={!passwordsReady}
        onPress={() => void onSubmit()}
      />
      <TextLink label="Already have an account" onPress={() => router.replace("/(auth)/login")} />
    </AuthScreen>
  );
}
