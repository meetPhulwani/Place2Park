import { useCallback, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cancelBooking, fetchBooking } from "../../../src/api/bookings";
import { ApiRequestError } from "../../../src/api/client";
import { Button } from "../../../src/components/button";
import { PriceBreakdownView } from "../../../src/components/booking/price-breakdown";
import { PayButton } from "../../../src/components/payment/pay-button";
import { Notice } from "../../../src/components/notice";
import { ErrorState, Header, Screen, SectionHeader, Sheet, SkeletonBlock } from "../../../src/components/seeker/ui";
import { StatusBadge } from "../../../src/components/ui";
import { colors, fonts, layout, type } from "../../../src/constants/theme";
import { CANCELLATION_POLICY, canCancelBooking, holdExpired, refundResultMessage } from "../../../src/lib/booking";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const submitLock = createSubmitLock();

export default function BookingDetailScreen() {
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const bookingId = Array.isArray(id) ? id[0] : id;
  const insets = useSafeAreaInsets();
  const justCreated = (Array.isArray(fresh) ? fresh[0] : fresh) === "1";
  const api = useApiClient();
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const booking = useQuery({
    queryKey: ["booking", bookingId],
    enabled: Boolean(bookingId),
    staleTime: 0,
    queryFn: () => fetchBooking(api, bookingId ?? ""),
  });
  const refresh = booking.refetch;
  useFocusEffect(useCallback(() => {
    void refresh();
  }, [refresh]));
  useExpireSession(booking.error);
  const cancel = useMutation({
    mutationFn: () => cancelBooking(api, bookingId ?? ""),
    onSuccess: async (response) => {
      setConfirming(false);
      setResult(refundResultMessage(response.refunded, response.refundStatus));
      await queryClient.invalidateQueries({ queryKey: ["booking", bookingId] });
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["quote"] });
    },
  });
  const detail = booking.data;
  const expired = detail ? holdExpired(detail.status, detail.expiresAt) : false;
  const cancellable = detail ? canCancelBooking(detail.status, detail.start) && !expired : false;

  return (
    <Screen>
      <Header inset title="Booking" onBack={() => router.back()} />
      {booking.isPending ? <View style={styles.pad}><SkeletonBlock /></View> : null}
      {booking.isError ? (
        <View style={styles.pad}>
          <ErrorState
            message={booking.error instanceof ApiRequestError ? booking.error.message : "This booking could not be loaded."}
            onRetry={() => void booking.refetch()}
          />
        </View>
      ) : null}
      {detail ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          {justCreated ? <Notice tone="success" message="The hold is created. Complete payment before it expires. The booking stays unpaid until Razorpay is verified." /> : null}
          {detail.status === "PENDING" && !expired ? (
            <PayButton bookingId={detail.id} bookingCode={detail.code} amountPaise={detail.total} />
          ) : null}
          <Text style={type.screen}>{detail.title}</Text>
          <Text style={type.note}>Reference {detail.code || "pending"}</Text>
          <StatusBadge status={detail.status} expired={expired} />
          {detail.images[0] ? <Image source={{ uri: detail.images[0].url }} style={styles.photo} accessibilityLabel={detail.images[0].alt || detail.title} /> : null}
          <Text style={styles.body}>{detail.area || "Location is shown after the listing loads."}</Text>
          {detail.address ? <Text style={styles.body}>{detail.address}</Text> : <Text style={styles.meta}>The exact address stays hidden until the booking is confirmed.</Text>}
          <Text style={styles.meta}>Host: {detail.hostName}</Text>
          <Text style={styles.body}>{formatWhen(detail.start)} – {formatWhen(detail.end)}</Text>
          <Text style={styles.body}>{detail.vehicleType} {detail.vehiclePlate}</Text>
          <Text style={styles.meta}>Payment: {detail.paymentStatus ?? "Not supplied"}</Text>
          {detail.refundStatus ? <Text style={styles.meta}>Refund: {detail.refundStatus}</Text> : null}
          {expired ? <Notice message="This unpaid hold has expired. Choose the time again from the listing." /> : null}
          <PriceBreakdownView
            breakdown={{
              parkingFee: detail.parkingFee,
              driverFee: detail.driverFee,
              total: detail.total,
              hostCommission: detail.hostCommission,
              hostEarning: detail.hostEarning,
              durationMins: detail.durationMins,
            }}
          />
          <SectionHeader title="Cancellation" />
          <Text style={styles.body}>{CANCELLATION_POLICY}</Text>
          {detail.instructions ? <Text style={styles.body}>{detail.instructions}</Text> : null}
          {detail.accessCode ? <Text style={styles.body}>Access code: {detail.accessCode}</Text> : null}
          {cancellable ? <Button label="Cancel booking" variant="secondary" onPress={() => setConfirming(true)} /> : null}
          {result ? <Notice tone="success" message={result} /> : null}
          {cancel.error instanceof ApiRequestError ? <Notice message={cancel.error.message} /> : null}
        </ScrollView>
      ) : null}
      <Sheet visible={confirming} title="Cancel this booking?" onClose={() => setConfirming(false)}>
        <Text style={styles.body}>{CANCELLATION_POLICY}</Text>
        <Button
          label="Confirm cancellation"
          loading={cancel.isPending}
          onPress={() => {
            void submitLock(async () => {
              try {
                await cancel.mutateAsync();
              } catch {
                setConfirming(false);
              }
            });
          }}
        />
      </Sheet>
    </Screen>
  );
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: layout.screen },
  content: { paddingHorizontal: layout.screen, gap: layout.gap, alignSelf: "stretch" },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  body: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  photo: { width: "100%", height: layout.photo, borderRadius: layout.radius, backgroundColor: colors.soft },
});
