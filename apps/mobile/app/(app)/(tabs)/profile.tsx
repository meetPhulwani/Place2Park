import { StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import * as Linking from "expo-linking";
import { useQuery } from "@tanstack/react-query";
import { listVehicles } from "../../../src/api/bookings";
import { fetchHostReviews } from "../../../src/api/host";
import { BrandHeader } from "../../../src/components/brand-header";
import { Button } from "../../../src/components/button";
import { SettingLink, SettingValue, SettingsCard, SettingsNote } from "../../../src/components/settings-ui";
import { ProfileHeader, SectionHeader } from "../../../src/components/ui";
import { EmptyState, ErrorState, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../../src/constants/theme";
import { isProviderRole, roleLabel } from "../../../src/lib/settings";
import { useAuth } from "../../../src/services/auth-context";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";
import { ApiRequestError } from "../../../src/api/client";

const TERMS = "https://www.place2park.me/terms-and-conditions";
const PRIVACY = "https://www.place2park.me/privacy-policy";

export default function ProfileScreen() {
  const { state, logout } = useAuth();
  const api = useApiClient();
  const signedIn = state.status === "signed-in";
  const provider = signedIn && isProviderRole(state.user.role);
  const vehicles = useQuery({
    queryKey: ["vehicles"],
    enabled: signedIn && !provider,
    queryFn: () => listVehicles(api),
  });
  const reviews = useQuery({
    queryKey: ["host", "reviews"],
    enabled: provider,
    queryFn: () => fetchHostReviews(api),
  });
  useExpireSession(vehicles.error);
  useExpireSession(reviews.error);
  if (!signedIn) return null;
  const user = state.user;
  const avg =
    reviews.data && reviews.data.length > 0
      ? reviews.data.reduce((sum, row) => sum + row.rating, 0) / reviews.data.length
      : null;

  return (
    <Screen scroll tabInset>
      <BrandHeader />
      <ProfileHeader name={user.name} email={user.email} role={roleLabel(user.role)} image={user.image} />
      <SectionHeader title="Personal information" />
      <SettingsCard>
        <SettingValue label="Name" value={user.name} />
        <SettingValue label="Email" value={user.email} />
        <SettingValue label="Phone" value={user.phone?.trim() || "Not added"} />
        {typeof user.hostVerified === "boolean" && provider ? (
          <SettingValue label="Verification" value={user.hostVerified ? "Verified provider" : "Pending verification"} />
        ) : null}
      </SettingsCard>
      {!provider ? (
        <>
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
        </>
      ) : null}
      {provider ? (
        <>
          <SectionHeader title="Activity" subtitle="Reviews from drivers after completed bookings." />
          {reviews.isPending ? <SkeletonBlock /> : null}
          {reviews.isError ? (
            <ErrorState
              message={reviews.error instanceof ApiRequestError ? reviews.error.message : "Reviews could not be loaded."}
              onRetry={() => void reviews.refetch()}
            />
          ) : null}
          {reviews.isSuccess && reviews.data.length === 0 ? (
            <EmptyState title="No reviews yet" body="Drivers can leave a review after a booking is completed." />
          ) : null}
          {reviews.isSuccess && reviews.data.length > 0 ? (
            <SettingsCard>
              <SettingValue label="Average rating" value={avg != null ? `${avg.toFixed(1)} · ${reviews.data.length} reviews` : "—"} />
              {reviews.data.map((review) => (
                <View key={review.id} style={styles.reviewRow}>
                  <Text style={styles.reviewTitle}>
                    {review.spaceTitle} · {review.rating}/5
                  </Text>
                  <Text style={styles.reviewMeta}>{review.authorName}</Text>
                  {review.comment ? <Text style={styles.reviewBody}>{review.comment}</Text> : null}
                </View>
              ))}
            </SettingsCard>
          ) : null}
        </>
      ) : (
        <SectionHeader title="Activity" />
      )}
      <SettingsCard>
        <SettingLink label="Settings" onPress={() => router.push("/(app)/settings" as Href)} />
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
  reviewRow: { gap: 4, paddingVertical: layout.tight, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  reviewTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  reviewMeta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  reviewBody: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
});
