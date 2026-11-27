import { useState } from "react";
import { router } from "expo-router";
import { requestPasswordReset, submitPasswordReset } from "../../../src/api/auth";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { Header, Screen } from "../../../src/components/seeker/ui";
import { SettingsNote, SettingsPanel } from "../../../src/components/settings-ui";
import { PASSWORD_MESSAGE, RESET_SENT_MESSAGE, passwordIssue } from "../../../src/lib/account-rules";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useAuth } from "../../../src/services/auth-context";

export default function SetPasswordScreen() {
  const api = useApiClient();
  const { state, logout } = useAuth();
  const email = state.status === "signed-in" ? state.user.email : "";
  const [run] = useState(() => createSubmitLock());
  const [sent, setSent] = useState(false);
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    await run(async () => {
      setBusy(true);
      setError(null);
      try {
        await requestPasswordReset(api, email);
        setSent(true);
        setMessage(RESET_SENT_MESSAGE);
      } catch (err) {
        setError(err instanceof ApiRequestError ? err.message : "The reset email could not be sent.");
      } finally {
        setBusy(false);
      }
    });
  }

  async function save() {
    const issue = passwordIssue(password);
    if (token.trim().length < 20 || token.trim().length > 200) {
      setError("Enter the reset token from the email.");
      return;
    }
    if (issue) {
      setError(issue);
      return;
    }
    await run(async () => {
      setBusy(true);
      try {
        await submitPasswordReset(api, token.trim(), password);
        setMessage("Password updated. Log in with the new password.");
        await logout();
      } catch (err) {
        setError(err instanceof ApiRequestError ? err.message : "The password could not be updated.");
        setBusy(false);
      }
    });
  }

  return (
    <Screen scroll>
      <Header title="Set a password" subtitle="The reset email does not confirm whether an address is registered." onBack={() => router.back()} />
      <SettingsPanel>
        <SettingsNote>A reset link is sent to {email}. After the password is saved, this device is signed out.</SettingsNote>
        <Button label="Send reset email" variant="secondary" loading={busy} onPress={() => void send()} />
        {sent ? (
          <>
            <Field label="Reset token" value={token} autoCapitalize="none" onChangeText={setToken} />
            <Field label="New password" value={password} secureTextEntry passwordToggle autoComplete="new-password" onChangeText={setPassword} />
            <SettingsNote>{PASSWORD_MESSAGE}</SettingsNote>
            <Button label="Update password" loading={busy} onPress={() => void save()} />
          </>
        ) : null}
      </SettingsPanel>
      {message ? <Notice message={message} tone="success" /> : null}
      {error ? <Notice message={error} /> : null}
    </Screen>
  );
}
