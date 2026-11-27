import { useState } from "react";
import { Share } from "react-native";
import { router, type Href } from "expo-router";
import * as Linking from "expo-linking";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { exportAccountData, fetchAccountSettings, savePrivacyPreferences } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { SettingLink, SettingSwitch, SettingsCard, SettingsNote } from "../../../src/components/settings-ui";
import { isHostRole } from "../../../src/lib/settings";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const TERMS = "https://www.place2park.me/terms-and-conditions";
const PRIVACY = "https://www.place2park.me/privacy-policy";

export default function PrivacySettingsScreen() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const settings = useQuery({ queryKey: ["account-settings"], queryFn: () => fetchAccountSettings(api) });
  useExpireSession(settings.error);
  const [run] = useState(() => createSubmitLock());
  const [message, setMessage] = useState<string | null>(null);
  const [tone, setTone] = useState<"danger" | "success">("success");
  const [busy, setBusy] = useState(false);
  const privacy = settings.data?.privacy;

  async function save(next: { showPublicHostName: boolean; marketingEmail: boolean }) {
    await run(async () => {
      setBusy(true);
      try {
        await savePrivacyPreferences(api, next);
        await queryClient.invalidateQueries({ queryKey: ["account-settings"] });
        setTone("success");
        setMessage("Privacy preferences saved.");
      } catch (error) {
        setTone("danger");
        setMessage(error instanceof ApiRequestError ? error.message : "We couldn't save those preferences.");
        await settings.refetch();
      } finally {
        setBusy(false);
      }
    });
  }

  async function download() {
    await run(async () => {
      setBusy(true);
      try {
        const data = await exportAccountData(api);
        const shared = await Share.share({ title: "Place2Park data", message: JSON.stringify(data, null, 2) });
        if (shared.action === Share.dismissedAction) return;
        setTone("success");
        setMessage("Your data download is ready.");
      } catch (error) {
        if (error instanceof Error && error.message === "User did not share") return;
        setTone("danger");
        setMessage(error instanceof ApiRequestError ? error.message : "We couldn't prepare your data.");
      } finally {
        setBusy(false);
      }
    });
  }

  return (
    <Screen scroll>
      <Header title="Privacy & Legal" onBack={() => router.back()} />
      {settings.isPending ? <SkeletonBlock /> : null}
      {settings.isError ? <ErrorState message={settings.error instanceof ApiRequestError ? settings.error.message : "We couldn't load your settings."} onRetry={() => void settings.refetch()} /> : null}
      {privacy ? (
        <SettingsCard>
          {isHostRole(settings.data?.role) ? (
            <SettingSwitch label="Show my name on listings" value={privacy.showPublicHostName} disabled={busy} onChange={(value) => void save({ ...privacy, showPublicHostName: value })} />
          ) : null}
          <SettingSwitch label="Marketing email" value={privacy.marketingEmail} disabled={busy} onChange={(value) => void save({ ...privacy, marketingEmail: value })} />
        </SettingsCard>
      ) : null}
      <SettingsNote>A download contains only your account, vehicles, favorites, bookings, payments, and payout status.</SettingsNote>
      <Button label="Download my data" variant="secondary" loading={busy} onPress={() => void download()} />
      <SettingsCard>
        <SettingLink label="Consent preferences" detail="Terms and Privacy acknowledgements" onPress={() => router.push("/(app)/settings/consent" as Href)} />
        <SettingLink label="Privacy policy" onPress={() => void Linking.openURL(PRIVACY)} />
        <SettingLink label="Terms and conditions" onPress={() => void Linking.openURL(TERMS)} />
      </SettingsCard>
      {message ? <Notice message={message} tone={tone} /> : null}
    </Screen>
  );
}
