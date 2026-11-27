import { StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import * as Linking from "expo-linking";
import { useQuery } from "@tanstack/react-query";
import { listVehicles } from "../../../src/api/bookings";
import { BrandHeader } from "../../../src/components/brand-header";
import { Button } from "../../../src/components/button";
import { SettingLink, SettingValue, SettingsCard, SettingsNote } from "../../../src/components/settings-ui";
import { ProfileHeader, SectionHeader } from "../../../src/components/ui";
import { Screen } from "../../../src/components/seeker/ui";
import { layout } from "../../../src/constants/theme";
import { useAuth } from "../../../src/services/auth-context";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const ROLE_LABELS: Record<string, string> = {
  DRIVER: "Seeker",
  HOST: "Keeper",
  BOTH: "All-rounder",
  ADMIN: "Administrator",
};

const TERMS = "https://www.place2park.me/terms-and-conditions";
const PRIVACY = "https://www.place2park.me/privacy-policy";

export default function ProfileScreen() {
  const { state, logout } = useAuth();
  const api = useApiClient();
  const signedIn = state.status === "signed-in";
  const vehicles = useQuery({
    queryKey: ["vehicles"],
    enabled: signedIn,
    queryFn: () => listVehicles(api),
  });
  useExpireSession(vehicles.error);
  if (!signedIn) return null;
  const user = state.user;

  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <ProfileHeader name={user.name} email={user.email} role={ROLE_LABELS[user.role] ?? user.role} image={user.image} />
      <SectionHeader title="Personal information" />
      <SettingsCard>
        <SettingValue label="Name" value={user.name} />
        <SettingValue label="Email" value={user.email} />
        <SettingValue label="Phone" value={user.phone?.trim() || "Not added"} />
      </SettingsCard>
      <SectionHeader title="Registered vehicles" />
      {vehicles.isPending ? <SettingsNote>Loading vehicles</SettingsNote> : null}
      {vehicles.isError ? <SettingsNote>Vehicles could not be loaded.</SettingsNote> : null}
      {vehicles.isSuccess && vehicles.data.length === 0 ? <SettingsNote>Add a vehicle when you book a space.</SettingsNote> : null}
      {vehicles.data && vehicles.data.length > 0 ? (
        <SettingsCard>
          {vehicles.data.map((vehicle) => (
            <SettingValue
              key={vehicle.id}
              label={vehicle.type === "BIKE" ? "Bike" : "Car"}
              value={[vehicle.plate, vehicle.make, vehicle.model].filter(Boolean).join(" · ")}
            />
          ))}
        </SettingsCard>
      ) : null}
      <SectionHeader title="Activity" />
      <SettingsCard>
        <SettingLink label="Settings" onPress={() => router.push("/(app)/settings" as Href)} />
        {user.role === "HOST" || user.role === "BOTH" || user.role === "ADMIN" ? <SettingLink label="Host tools" onPress={() => router.push("/(app)/host" as Href)} /> : null}
        <SettingLink label="Privacy policy" onPress={() => void Linking.openURL(PRIVACY)} />
        <SettingLink label="Terms and conditions" onPress={() => void Linking.openURL(TERMS)} />
      </SettingsCard>
      <View style={styles.logout}>
        <Button label="Log out" variant="danger" onPress={() => void logout()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  logout: { marginTop: layout.tight },
});
