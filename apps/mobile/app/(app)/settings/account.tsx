import { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { deleteAccount, fetchAccountSettings } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, Sheet, SkeletonBlock } from "../../../src/components/seeker/ui";
import { SettingValue, SettingsCard, SettingsDangerZone, SettingsNote } from "../../../src/components/settings-ui";
import { colors, fonts } from "../../../src/constants/theme";
import { confirmationMatches, joinedLabel, roleLabel, statusLabel, typedConfirmation } from "../../../src/lib/settings";
import { useAuth } from "../../../src/services/auth-context";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

export default function AccountSettingsScreen() {
  const api = useApiClient();
  const { logout } = useAuth();
  const settings = useQuery({ queryKey: ["account-settings"], queryFn: () => fetchAccountSettings(api) });
  useExpireSession(settings.error);
  const [step, setStep] = useState<"closed" | "warning" | "confirm">("closed");
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const admin = settings.data?.role === "ADMIN";

  async function remove() {
    if (!confirmationMatches(phrase) || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await deleteAccount(api, phrase);
      await logout();
    } catch (error) {
      setMessage(error instanceof ApiRequestError ? error.message : "We couldn't delete this account.");
      setBusy(false);
    }
  }

  return (
    <Screen scroll>
      <Header title="Account" onBack={() => router.back()} />
      {settings.isPending ? <SkeletonBlock /> : null}
      {settings.isError ? <ErrorState message={settings.error instanceof ApiRequestError ? settings.error.message : "We couldn't load your settings."} onRetry={() => void settings.refetch()} /> : null}
      {settings.data ? (
        <SettingsCard>
          <SettingValue label="Status" value={statusLabel(settings.data.status)} />
          <SettingValue label="Account type" value={roleLabel(settings.data.role)} />
          <SettingValue label="Joined" value={joinedLabel(settings.data.joinedAt)} />
        </SettingsCard>
      ) : null}
      <SettingsDangerZone
        title="Delete account"
        body="Account deletion is permanent once it is finalized. Download anything you want to keep before you continue."
      >
        {admin ? (
          <SettingsNote>Administrator accounts cannot be deleted from this page.</SettingsNote>
        ) : (
          <Button
            label="Delete account"
            variant="danger"
            onPress={() => {
              setPhrase("");
              setMessage(null);
              setStep("warning");
            }}
          />
        )}
      </SettingsDangerZone>
      <Sheet visible={step === "warning"} title="Delete your account" onClose={() => setStep("closed")}>
        <Text style={styles.sheetCopy}>
          An active booking, a refund that is still processing, or a host payout that has not been paid can prevent deletion. Booking, payment, tax, and audit records may be retained where required. Download any data you want to keep from Privacy before you continue.
        </Text>
        <Button label="Continue to Delete Account" variant="danger" onPress={() => setStep("confirm")} />
        <Button label="Cancel" variant="secondary" onPress={() => setStep("closed")} />
      </Sheet>
      <Sheet
        visible={step === "confirm"}
        title="Confirm account deletion"
        onClose={() => {
          if (!busy) setStep("closed");
        }}
      >
        <Text style={styles.sheetBody}>To permanently request account deletion, type CONFIRM in the box below.</Text>
        <Field
          label="Confirmation"
          value={phrase}
          autoCapitalize="characters"
          autoCorrect={false}
          onChangeText={(value) => setPhrase(typedConfirmation(phrase, value))}
          error={phrase.length > 0 && !confirmationMatches(phrase) ? "Type the exact word CONFIRM." : null}
        />
        {message ? <Notice message={message} /> : null}
        <Button label="Delete account" variant="danger" loading={busy} disabled={!confirmationMatches(phrase)} onPress={() => void remove()} />
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={() => setStep("closed")} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sheetCopy: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  sheetBody: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
});
