import { useCallback, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useFocusEffect, useLocalSearchParams, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addVehicle, createBooking, fetchQuote, listVehicles } from "../../../src/api/bookings";
import { ApiRequestError } from "../../../src/api/client";
import { fetchListing } from "../../../src/api/parking";
import { Button } from "../../../src/components/button";
import { PriceBreakdownView } from "../../../src/components/booking/price-breakdown";
import { Field } from "../../../src/components/field";
import { Notice } from "../../../src/components/notice";
import { Chip, ErrorState, Header, Screen, SectionHeader, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts, layout, type } from "../../../src/constants/theme";
import {
  bookingSelectionIssue,
  dateChoices,
  displayedBreakdown,
  durationChoices,
  formatDuration,
  quoteMatchesSelection,
  startFrom,
  timeChoices,
  type VehicleCode,
} from "../../../src/lib/booking";
import { createSubmitLock } from "../../../src/lib/submit-lock";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

const submitLock = createSubmitLock();
const dates = dateChoices();
const times = timeChoices();

export default function BookingEntryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listingId = Array.isArray(id) ? id[0] : id;
  const insets = useSafeAreaInsets();
  const api = useApiClient();
  const queryClient = useQueryClient();
  const listing = useQuery({
    queryKey: ["listing", listingId],
    enabled: Boolean(listingId),
    queryFn: () => fetchListing(api, listingId ?? ""),
  });
  const vehicles = useQuery({ queryKey: ["vehicles"], queryFn: () => listVehicles(api) });
  const space = listing.data;
  const choices = durationChoices(space?.minDurationMins ?? 60, space?.maxDurationMins ?? 1440);
  const [date, setDate] = useState(dates[0] ?? "");
  const [time, setTime] = useState(nextHalfHourLabel());
  const [durationChoice, setDurationChoice] = useState(60);
  const durationMins = choices.includes(durationChoice) ? durationChoice : choices[0] ?? 60;
  const [vehicleId, setVehicleId] = useState<string | null>(null);
  const [plate, setPlate] = useState("");
  const [newType, setNewType] = useState<VehicleCode>("CAR");
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const start = startFrom(date, time);
  const allowed = space?.vehicleTypeCodes ?? ["CAR"];
  const compatible = (vehicles.data ?? []).filter((vehicle) => allowed.includes(vehicle.type));
  const selected = compatible.find((vehicle) => vehicle.id === vehicleId) ?? compatible[0] ?? null;

  const quote = useQuery({
    queryKey: ["quote", listingId, start?.toISOString() ?? "", durationMins],
    enabled: Boolean(listingId && start),
    staleTime: 0,
    queryFn: () => fetchQuote(api, listingId ?? "", start?.toISOString() ?? "", durationMins),
  });
  const refreshQuote = quote.refetch;
  const refreshVehicles = vehicles.refetch;
  useFocusEffect(useCallback(() => {
    void refreshQuote();
    void refreshVehicles();
  }, [refreshQuote, refreshVehicles]));
  useExpireSession(listing.error ?? vehicles.error ?? quote.error);

  const saveVehicle = useMutation({
    mutationFn: () => addVehicle(api, { type: allowed.includes(newType) ? newType : allowed[0] ?? "CAR", plate }),
    onSuccess: async () => {
      setPlate("");
      setAdding(false);
      await queryClient.invalidateQueries({ queryKey: ["vehicles"] });
    },
  });
  const reserve = useMutation({
    mutationFn: () => {
      if (!listingId || !start || !selected) throw new Error("Choose a vehicle and time.");
      return createBooking(api, {
        spaceId: listingId,
        start: start.toISOString(),
        durationMins,
        vehicleType: selected.type,
        vehiclePlate: selected.plate,
      });
    },
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ["bookings"] });
      await queryClient.invalidateQueries({ queryKey: ["quote", listingId] });
      router.replace({ pathname: "/(app)/booking/[id]", params: { id: created.bookingId, fresh: "1" } } as unknown as Href);
    },
  });

  const localIssue = bookingSelectionIssue({
    start,
    durationMins,
    minDurationMins: space?.minDurationMins ?? 60,
    maxDurationMins: space?.maxDurationMins ?? 1440,
    vehicleType: selected?.type ?? null,
    allowedVehicles: allowed,
    plate: selected?.plate ?? "",
  });
  const currentQuote = quoteMatchesSelection(quote.data ?? null, start, durationMins) ? quote.data ?? null : null;
  const availabilityIssue = currentQuote && !currentQuote.available ? currentQuote.message ?? "Parking is already booked for this time." : null;
  const shownError = error ?? localIssue ?? (reserve.error instanceof ApiRequestError ? reserve.error.message : null) ?? availabilityIssue;

  async function confirm() {
    setError(localIssue);
    if (localIssue || !currentQuote?.available || quote.isFetching) return;
    try {
      await submitLock(() => reserve.mutateAsync());
    } catch (err) {
      if (err instanceof ApiRequestError && err.code === "CONSENT_REQUIRED") {
        Alert.alert("Action required", "To book a parking space, please review and accept both the Terms & Conditions and Privacy Policy.", [
          { text: "Not now", style: "cancel" },
          { text: "Review", onPress: () => router.push("/(app)/settings/consent" as Href) },
        ]);
      }
    }
  }

  return (
    <Screen>
      <Header inset title="Book parking" subtitle={space?.title} onBack={() => router.back()} />
      {listing.isPending ? <View style={styles.pad}><SkeletonBlock /></View> : null}
      {listing.isError ? <View style={styles.pad}><ErrorState message="This listing could not be loaded." onRetry={() => void listing.refetch()} /></View> : null}
      {space ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <SectionHeader title="Date" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {dates.map((value) => <Chip key={value} label={value.slice(5)} selected={value === date} onPress={() => setDate(value)} />)}
          </ScrollView>
          <SectionHeader title="Start time" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {times.map((value) => <Chip key={value} label={value} selected={value === time} onPress={() => setTime(value)} />)}
          </ScrollView>
          <SectionHeader title="Duration" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {choices.map((value) => <Chip key={value} label={formatDuration(value)} selected={value === durationMins} onPress={() => setDurationChoice(value)} />)}
          </ScrollView>
          <SectionHeader title="Vehicle" />
          {vehicles.isError ? <ErrorState message="Vehicles could not be loaded." onRetry={() => void vehicles.refetch()} /> : null}
          {compatible.length === 0 ? <Text style={type.note}>Add a {allowed.join(" or ").toLowerCase()} that is registered to your account.</Text> : null}
          <View style={styles.rowWrap}>
            {compatible.map((vehicle) => (
              <Chip key={vehicle.id} label={`${vehicle.type} ${vehicle.plate}`} selected={vehicle.id === vehicleId} onPress={() => setVehicleId(vehicle.id)} />
            ))}
          </View>
          {adding ? (
            <View style={styles.stack}>
              <View style={styles.rowWrap}>
                {allowed.map((type) => <Chip key={type} label={type === "CAR" ? "Car" : "Bike"} selected={newType === type} onPress={() => setNewType(type)} />)}
              </View>
              <Field label="Vehicle number" value={plate} autoCapitalize="characters" onChangeText={setPlate} />
              <Button label="Save vehicle" variant="secondary" loading={saveVehicle.isPending} onPress={() => saveVehicle.mutate()} />
            </View>
          ) : (
            <Button label="Add a vehicle" variant="secondary" onPress={() => setAdding(true)} />
          )}
          {saveVehicle.error instanceof ApiRequestError ? <Notice message={saveVehicle.error.message} /> : null}
          <SectionHeader title="Availability and price" />
          {quote.isFetching ? <Text style={type.note}>Checking the latest availability…</Text> : null}
          {quote.isError ? <ErrorState message={quote.error instanceof ApiRequestError ? quote.error.message : "The quote could not be loaded."} onRetry={() => void quote.refetch()} /> : null}
          {currentQuote ? <PriceBreakdownView breakdown={displayedBreakdown(currentQuote, null)} /> : null}
          {currentQuote?.available ? <Text style={styles.ok}>This time is available.</Text> : null}
          <Text style={type.body}>Confirming reserves the space for 12 minutes. Razorpay checkout opens on the next screen, and the booking is confirmed only after the server verifies the payment.</Text>
          {shownError ? <Notice message={shownError} /> : null}
          <Button
            label="Reserve and pay"
            loading={reserve.isPending}
            disabled={Boolean(localIssue) || !currentQuote?.available || quote.isFetching}
            onPress={() => void confirm()}
          />
        </ScrollView>
      ) : null}
    </Screen>
  );
}

function nextHalfHourLabel(now = new Date()): string {
  const next = new Date(now);
  next.setSeconds(0, 0);
  const minutes = next.getMinutes();
  next.setMinutes(minutes < 30 ? 30 : 0);
  if (minutes >= 30) next.setHours(next.getHours() + 1);
  return `${String(next.getHours()).padStart(2, "0")}:${String(next.getMinutes()).padStart(2, "0")}`;
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: layout.screen },
  content: { paddingHorizontal: layout.screen, gap: layout.gap, paddingBottom: 0 },
  ok: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  row: { gap: layout.tight, paddingVertical: 2, alignItems: "center" },
  rowWrap: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: layout.tight },
  stack: { gap: layout.tight },
});
