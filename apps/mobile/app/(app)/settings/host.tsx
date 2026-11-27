import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { fetchPayoutDetails } from "../../../src/api/settings";
import { ApiRequestError } from "../../../src/api/client";
import { Header, Screen, TextCard } from "../../../src/components/seeker/ui";
import { SettingLink, SettingsCard } from "../../../src/components/settings-ui";
import { useApiClient } from "../../../src/services/api";
import { useAuth } from "../../../src/services/auth-context";

export default function HostSettingsScreen() {
  const api = useApiClient();
  const { state } = useAuth();
  const user = state.status === "signed-in" ? state.user : null;
  const payout = useQuery({ queryKey: ["payout-details"], queryFn: () => fetchPayoutDetails(api) });
  const verified = user?.hostVerified === true;
  const status = payout.data?.verified ? "Verified" : payout.data?.configured ? "Awaiting verification" : "Not configured";
  return (
    <Screen scroll>
      <Header title="Host settings" subtitle="Verification, payouts and account basics." onBack={() => router.back()} />
      <TextCard
        title={verified ? "You're a verified host" : "Verification pending"}
        body={
          verified
            ? "Your listings carry the verified badge, which improves booking rates."
            : "Our team verifies hosts as part of listing review. Publishing a complete listing with photos speeds this up."
        }
      />
      <SettingsCard>
        <SettingLink
          label="Payout settings"
          detail={payout.isError ? (payout.error instanceof ApiRequestError ? payout.error.message : "Couldn't load payout settings.") : payout.data?.accountLast4 ? `${status}. Account ending ${payout.data.accountLast4}. Full numbers stay encrypted.` : `${status}. Add the bank account that should receive your earnings.`}
          onPress={() => router.push("/(app)/settings/payments" as Href)}
        />
        <SettingLink label="Account profile" detail={[user?.name, user?.email, user?.phone].filter(Boolean).join(" · ")} onPress={() => router.push("/(app)/settings/profile" as Href)} />
        <SettingLink label="Account settings" detail="Notifications, privacy, and deletion" onPress={() => router.push("/(app)/settings" as Href)} />
      </SettingsCard>
    </Screen>
  );
}
