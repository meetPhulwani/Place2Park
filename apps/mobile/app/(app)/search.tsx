import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Clock from "lucide-react-native/icons/clock";
import { fetchPlaceDetails, suggestPlaces } from "../../src/api/parking";
import { Field } from "../../src/components/field";
import { Button } from "../../src/components/button";
import { Header, Screen, SectionHeader } from "../../src/components/seeker/ui";
import { colors, fonts, layout } from "../../src/constants/theme";
import type { ExplorePlace } from "../../src/lib/explore-location";
import { isUsableCoordinate } from "../../src/lib/explore-location";
import { createSearchDebounce } from "../../src/lib/search";
import type { PlacePrediction } from "../../src/types/listing";
import { useApiClient } from "../../src/services/api";
import { clearRecentPlaces, hydrateRecentPlaces, rememberRecentPlace } from "../../src/services/recent-places";

function newSessionToken() {
  return `p2p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function SearchScreen() {
  const api = useApiClient();
  const [text, setText] = useState("");
  const [debounced, setDebounced] = useState("");
  const [recent, setRecent] = useState<ExplorePlace[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const sessionToken = useRef(newSessionToken());

  useEffect(() => {
    void hydrateRecentPlaces().then(setRecent);
  }, []);

  useEffect(() => {
    const debounce = createSearchDebounce(
      300,
      (fn, ms) => setTimeout(fn, ms),
      (id) => clearTimeout(id as ReturnType<typeof setTimeout>)
    );
    debounce.run(() => setDebounced(text.trim()));
    return () => debounce.cancel();
  }, [text]);

  const suggestions = useQuery({
    queryKey: ["suggest", debounced, sessionToken.current],
    enabled: debounced.length >= 2,
    queryFn: ({ signal }) => suggestPlaces(api, debounced, { sessionToken: sessionToken.current, signal }),
  });

  useEffect(() => {
    const next = suggestions.data?.sessionToken;
    if (next?.trim()) sessionToken.current = next.trim();
  }, [suggestions.data?.sessionToken]);

  const rows = suggestions.data?.predictions ?? [];

  async function openPlace(place: ExplorePlace) {
    if (!isUsableCoordinate(place.lat, place.lng)) return;
    const next = await rememberRecentPlace(place);
    setRecent(next);
    sessionToken.current = newSessionToken();
    router.push({
      pathname: "/(app)/results",
      params: {
        q: place.label,
        label: place.label,
        lat: String(place.lat),
        lng: String(place.lng),
      },
    } as unknown as Href);
  }

  async function openPrediction(prediction: PlacePrediction) {
    if (prediction.placeId && prediction.source !== "listing") {
      setResolvingId(prediction.id);
      try {
        const details = await fetchPlaceDetails(api, prediction.placeId, { sessionToken: sessionToken.current });
        await openPlace({
          lat: details.lat,
          lng: details.lng,
          label: details.name || prediction.mainText,
          secondary: details.formattedAddress || prediction.secondaryText || undefined,
          placeId: details.placeId,
          formattedAddress: details.formattedAddress,
          category: details.category || prediction.category,
        });
      } finally {
        setResolvingId(null);
      }
      return;
    }
    if (prediction.lat == null || prediction.lng == null || !isUsableCoordinate(prediction.lat, prediction.lng)) return;
    await openPlace({
      lat: prediction.lat,
      lng: prediction.lng,
      label: prediction.mainText,
      secondary: prediction.secondaryText || undefined,
      category: prediction.category,
    });
  }

  return (
    <Screen scroll>
      <Header title="Find parking" subtitle="Search a place, landmark, hospital, mall, station, or address." onBack={() => router.back()} />
      <Field label="Where" value={text} onChangeText={setText} autoCapitalize="words" autoCorrect={false} placeholder="Shivaji Park, Dadar" />
      <View style={styles.actions}>
        <Button
          label="Clear"
          variant="secondary"
          onPress={() => {
            setText("");
            setDebounced("");
          }}
        />
      </View>
      {suggestions.isFetching ? <Text style={styles.note}>Looking up places</Text> : null}
      {suggestions.isError || suggestions.data?.provider === "unavailable" ? (
        <Text style={styles.note}>Place search is unavailable right now. Check your connection and try again.</Text>
      ) : null}
      {rows.map((place) => (
        <Pressable key={place.id} accessibilityRole="button" disabled={resolvingId != null} onPress={() => void openPrediction(place)} style={styles.row}>
          <View style={styles.copy}>
            <Text style={styles.main}>{place.mainText}</Text>
            {place.secondaryText ? <Text style={styles.secondary}>{place.secondaryText}</Text> : null}
            {place.category ? <Text style={styles.category}>{place.category}</Text> : null}
          </View>
          {resolvingId === place.id ? <ActivityIndicator color={colors.blue} /> : null}
        </Pressable>
      ))}
      {debounced.length >= 2 && suggestions.isSuccess && rows.length === 0 && suggestions.data?.provider !== "unavailable" ? (
        <Text style={styles.note}>No matching places found. Try a landmark or full address.</Text>
      ) : null}
      {recent.length > 0 ? <SectionHeader title="Recent searches" /> : null}
      {recent.map((item) => (
        <Pressable
          key={item.placeId || `${item.label}-${item.lat}-${item.lng}`}
          accessibilityRole="button"
          onPress={() => void openPlace(item)}
          style={styles.recentRow}
        >
          <Clock color={colors.muted} size={16} strokeWidth={2} />
          <View style={styles.copy}>
            <Text style={styles.main}>{item.label}</Text>
            {item.secondary ? <Text style={styles.secondary}>{item.secondary}</Text> : null}
          </View>
        </Pressable>
      ))}
      {recent.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void clearRecentPlaces().then(() => setRecent([]));
          }}
          style={styles.clearRecent}
        >
          <Text style={styles.clearLabel}>Clear recent searches</Text>
        </Pressable>
      ) : null}
      {recent.length === 0 ? <Text style={styles.note}>Places you select will appear here.</Text> : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { gap: layout.tight },
  note: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14 },
  row: { minHeight: layout.row, flexDirection: "row", alignItems: "center", gap: 12 },
  recentRow: { minHeight: layout.row, flexDirection: "row", alignItems: "center", gap: 12 },
  copy: { flex: 1, gap: 2 },
  main: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16 },
  secondary: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13 },
  category: { color: colors.blue, fontFamily: fonts.medium, fontSize: 12 },
  clearRecent: { minHeight: layout.hit, justifyContent: "center" },
  clearLabel: { color: colors.blue, fontFamily: fonts.semibold },
});
