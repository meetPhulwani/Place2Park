import { router, type Href } from "expo-router";
import { BrandHeader } from "../../../src/components/brand-header";
import { Header, Screen, SectionHeader } from "../../../src/components/seeker/ui";
import { SettingLink, SettingsCard } from "../../../src/components/settings-ui";
import { isHostRole } from "../../../src/lib/settings";
import { useAuth } from "../../../src/services/auth-context";

export default function SettingsHome() {
  const { state } = useAuth();
  const role = state.status === "signed-in" ? state.user.role : "SEEKER";
  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <Header title="Settings" subtitle="Account, security, notifications, privacy, and payments." onBack={() => router.back()} />
      <SectionHeader title="Account" />
      <SettingsCard>
        <SettingLink label="Profile" detail="Photo, name, email, phone, and vehicles" onPress={() => router.push("/(app)/settings/profile" as Href)} />
        <SettingLink label="Account" detail="Status, account type, and deletion" onPress={() => router.push("/(app)/settings/account" as Href)} />
        <SettingLink label="Security" detail="Password, sessions, and sign-out" onPress={() => router.push("/(app)/settings/security" as Href)} />
      </SettingsCard>
      <SectionHeader title="Preferences" />
      <SettingsCard>
        <SettingLink label="Notifications" detail="Email and in-app notices" onPress={() => router.push("/(app)/settings/notifications" as Href)} />
        <SettingLink label="Privacy & Legal" detail="Consent, name on listings, marketing email, and your data" onPress={() => router.push("/(app)/settings/privacy" as Href)} />
        <SettingLink label="Payments" detail="Receipts and payout account" onPress={() => router.push("/(app)/settings/payments" as Href)} />
      </SettingsCard>
      {isHostRole(role) ? (
        <>
          <SectionHeader title="Provider" />
          <SettingsCard>
            <SettingLink label="Provider settings" detail="Verification and payout account" onPress={() => router.push("/(app)/settings/host" as Href)} />
          </SettingsCard>
        </>
      ) : null}
      <SectionHeader title="Help and support" />
      <SettingsCard>
        <SettingLink label="Help Center" detail="Questions, tickets, and reports" onPress={() => router.push("/(app)/help" as Href)} />
      </SettingsCard>
    </Screen>
  );
}
