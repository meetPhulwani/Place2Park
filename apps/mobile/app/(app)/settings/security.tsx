import { useState } from "react";
import { Alert } from "react-native";
import { router, type Href } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { changeAccountPassword, fetchAccountSettings, revokeSessions } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../../src/components/seeker/ui";
import { SettingsNote, SettingsPanel } from "../../../src/components/settings-ui";
import { PASSWORD_MESSAGE } from "../../../src/lib/account-rules";
import { passwordChangeIssues } from "../../../src/lib/settings";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useAuth } from "../../../src/services/auth-context";
import { useExpireSession } from "../../../src/services/query";

export default function SecuritySettingsScreen() {
  const api = useApiClient();
  const { logout, adoptToken } = useAuth();
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["account-settings"], queryFn: () => fetchAccountSettings(api) });
  useExpireSession(settings.error);
  const [run] = useState(() => createSubmitLock());
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"danger" | "success">("danger");
  const [busy, setBusy] = useState(false);

  async function changePassword() {
    const issues = passwordChangeIssues({ current, next, confirm });
    setErrors(issues);
    if (issues.current || issues.next || issues.confirm) return;
    await run(async () => {
      setBusy(true);
      try {
        const token = await changeAccountPassword(api, { currentPassword: current, newPassword: next, confirmPassword: confirm });
        await adoptToken(token);
        setCurrent("");
        setNext("");
        setConfirm("");
        await queryClient.invalidateQueries({ queryKey: ["account-settings"] });
        setTone("success");
        setMessage("Password updated. Other devices have been signed out.");
      } catch (error) {
        setTone("danger");
        setMessage(error instanceof ApiRequestError ? error.message : "We couldn't change your password.");
      } finally {
        setBusy(false);
      }
    });
  }

  function signOutEverywhere() {
    Alert.alert("Log out of all devices", "Every current Place2Park login will be signed out, including this one.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Log out",
        style: "destructive",
        onPress: () => {
          void run(async () => {
            setBusy(true);
            try {
              await revokeSessions(api);
              await logout();
            } catch (error) {
              setTone("danger");
              setMessage(error instanceof ApiRequestError ? error.message : "We couldn't sign out your other sessions.");
              setBusy(false);
            }
          });
        },
      },
    ]);
  }

  return (
    <Screen scroll>
      <Header title="Security" onBack={() => router.back()} />
      {settings.isPending ? <SkeletonBlock /> : null}
      {settings.isError ? <ErrorState message={settings.error instanceof ApiRequestError ? settings.error.message : "We couldn't load your settings."} onRetry={() => void settings.refetch()} /> : null}
      {settings.data ? (
        <>
          <SectionHeader title="Password" />
          <SettingsPanel>
            {settings.data.hasPassword ? (
              <>
                <Field label="Current password" value={current} secureTextEntry passwordToggle autoComplete="current-password" onChangeText={setCurrent} error={errors.current} />
                <Field label="New password" value={next} secureTextEntry passwordToggle autoComplete="new-password" onChangeText={setNext} error={errors.next} />
                <Field label="Confirm new password" value={confirm} secureTextEntry passwordToggle autoComplete="new-password" onChangeText={setConfirm} error={errors.confirm} />
                <SettingsNote>{PASSWORD_MESSAGE}</SettingsNote>
                <Button label="Change password" loading={busy} onPress={() => void changePassword()} />
              </>
            ) : (
              <>
                <SettingsNote>This account uses Google. Set a password if you also want email sign-in.</SettingsNote>
                <Button label="Set a password" variant="secondary" onPress={() => router.push("/(app)/settings/set-password" as Href)} />
              </>
            )}
          </SettingsPanel>
          <SectionHeader title="Active sessions" />
          <SettingsPanel>
            <SettingsNote>{settings.data.sessionsDescription}</SettingsNote>
            <SettingsNote>Google login: {settings.data.googleConnected ? "connected" : "not connected"}.</SettingsNote>
            <Button label="Log out of this device" variant="secondary" onPress={() => void logout()} />
            <Button label="Log out of all devices" variant="danger" loading={busy} onPress={signOutEverywhere} />
          </SettingsPanel>
        </>
      ) : null}
      {message ? <Notice message={message} tone={tone} /> : null}
    </Screen>
  );
}
