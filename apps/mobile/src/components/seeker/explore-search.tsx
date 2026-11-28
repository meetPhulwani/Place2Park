import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import Clock from "lucide-react-native/icons/clock";
import MapPin from "lucide-react-native/icons/map-pin";
import Search from "lucide-react-native/icons/search";
import X from "lucide-react-native/icons/x";
import { fetchPlaceDetails, suggestPlaces } from "../../api/parking";
import { colors, fonts, layout } from "../../constants/theme";
import type { ExplorePlace } from "../../lib/explore-location";
import { isUsableCoordinate } from "../../lib/explore-location";
import { createSearchDebounce } from "../../lib/search";
import type { PlacePrediction } from "../../types/listing";
import { useApiClient } from "../../services/api";
import { clearRecentPlaces, hydrateRecentPlaces, listRecentPlaces, rememberRecentPlace } from "../../services/recent-places";

function newSessionToken() {
  return `p2p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function ExploreSearch({
  selectedLabel = "",
  onSelectPlace,
  onClearPlace,
}: {
  selectedLabel?: string;
  onSelectPlace: (place: ExplorePlace) => void;
  onClearPlace?: () => void;
}) {
  const api = useApiClient();
  const [draft, setDraft] = useState("");
  const [debounced, setDebounced] = useState("");
  const [focused, setFocused] = useState(false);
  const [recent, setRecent] = useState<ExplorePlace[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);
  const blurTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusInput = useRef<(() => void) | null>(null);
  const sessionToken = useRef(newSessionToken());
  const text = focused ? draft : selectedLabel;
  const showClear = text.length > 0;

  function clearSearch() {
    if (blurTimer.current) clearTimeout(blurTimer.current);
    setDraft("");
    setDebounced("");
    setResolveError(null);
    setFocused(true);
    sessionToken.current = newSessionToken();
    onClearPlace?.();
    requestAnimationFrame(() => focusInput.current?.());
  }

  useEffect(() => {
    void hydrateRecentPlaces().then(setRecent);
    return () => {
      if (blurTimer.current) clearTimeout(blurTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!focused) return;
    const debounce = createSearchDebounce(
      280,
      (fn, ms) => setTimeout(fn, ms),
      (id) => clearTimeout(id as ReturnType<typeof setTimeout>)
    );
    debounce.run(() => setDebounced(draft.trim()));
    return () => debounce.cancel();
  }, [draft, focused]);

  const suggestions = useQuery({
    queryKey: ["suggest", debounced, sessionToken.current],
    enabled: focused && debounced.length >= 2,
    queryFn: ({ signal }) => suggestPlaces(api, debounced, { sessionToken: sessionToken.current, signal }),
  });

  useEffect(() => {
    const next = suggestions.data?.sessionToken;
    if (next?.trim()) sessionToken.current = next.trim();
  }, [suggestions.data?.sessionToken]);

  const showPanel = focused;
  const showRecent = showPanel && debounced.length < 2;
  const showSuggestions = showPanel && debounced.length >= 2;
  const rows = suggestions.data?.predictions ?? [];
  const provider = suggestions.data?.provider;

  async function chooseResolved(place: ExplorePlace) {
    if (!isUsableCoordinate(place.lat, place.lng)) return;
    const next = await rememberRecentPlace(place);
    setRecent(next);
    setDraft(place.label);
    setDebounced(place.label);
    setFocused(false);
    setResolveError(null);
    setResolvingId(null);
    sessionToken.current = newSessionToken();
    onSelectPlace(place);
  }

  async function choosePrediction(prediction: PlacePrediction) {
    setResolveError(null);
    if (prediction.placeId && prediction.source !== "listing") {
      setResolvingId(prediction.id);
      try {
        const details = await fetchPlaceDetails(api, prediction.placeId, { sessionToken: sessionToken.current });
        await chooseResolved({
          lat: details.lat,
          lng: details.lng,
          label: details.name || prediction.mainText,
          secondary: details.formattedAddress || prediction.secondaryText || undefined,
          placeId: details.placeId,
          formattedAddress: details.formattedAddress,
          category: details.category || prediction.category,
        });
      } catch {
        setResolveError("That place could not be opened. Try another suggestion.");
        setResolvingId(null);
      }
      return;
    }
    if (prediction.lat == null || prediction.lng == null || !isUsableCoordinate(prediction.lat, prediction.lng)) {
      setResolveError("That place is missing map coordinates. Try another suggestion.");
      return;
    }
    await chooseResolved({
      lat: prediction.lat,
      lng: prediction.lng,
      label: prediction.mainText,
      secondary: prediction.secondaryText || undefined,
      category: prediction.category,
    });
  }

  return (
    <View style={styles.wrap}>
      <View style={[styles.field, focused && styles.fieldFocused]}>
        <Search color={colors.charcoal} size={18} strokeWidth={2} />
        <TextInput
          ref={(node) => {
            focusInput.current = node ? () => node.focus() : null;
          }}
          accessibilityLabel="Search a destination"
          value={text}
          onChangeText={(value) => {
            setDraft(value);
            setResolveError(null);
          }}
          onFocus={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            setDraft(selectedLabel);
            setDebounced("");
            setFocused(true);
            setRecent(listRecentPlaces());
          }}
          onBlur={() => {
            if (blurTimer.current) clearTimeout(blurTimer.current);
            blurTimer.current = setTimeout(() => setFocused(false), 160);
          }}
          placeholder="Search a place, landmark, or address"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          autoCorrect={false}
          returnKeyType="search"
          style={styles.input}
        />
        {showClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={clearSearch}
          >
            <X color={colors.muted} size={18} strokeWidth={2} />
          </Pressable>
        ) : null}
      </View>
      {showPanel ? (
        <View style={styles.panel}>
          {showRecent ? (
            <>
              <Text style={styles.heading}>Recent destinations</Text>
              {recent.length === 0 ? <Text style={styles.note}>Places you select will appear here.</Text> : null}
              {recent.map((place) => (
                <Pressable
                  key={place.placeId || `${place.label}-${place.lat}-${place.lng}`}
                  accessibilityRole="button"
                  onPress={() => void chooseResolved(place)}
                  style={styles.row}
                >
                  <Clock color={colors.muted} size={16} strokeWidth={2} />
                  <View style={styles.copy}>
                    <Text style={styles.main} numberOfLines={1}>
                      {place.label}
                    </Text>
                    {place.secondary || place.formattedAddress ? (
                      <Text style={styles.secondary} numberOfLines={1}>
                        {place.secondary || place.formattedAddress}
                      </Text>
                    ) : null}
                  </View>
                </Pressable>
              ))}
              {recent.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    void clearRecentPlaces().then(() => setRecent([]));
                  }}
                  style={styles.clear}
                >
                  <Text style={styles.clearLabel}>Clear recent searches</Text>
                </Pressable>
              ) : null}
            </>
          ) : null}
          {showSuggestions ? (
            <>
              {suggestions.isFetching ? (
                <View style={styles.loading}>
                  <ActivityIndicator color={colors.blue} />
                  <Text style={styles.note}>Searching places</Text>
                </View>
              ) : null}
              {suggestions.isError || provider === "unavailable" ? (
                <Text style={styles.note}>Place search is unavailable right now. Check your connection and try again.</Text>
              ) : null}
              {resolveError ? <Text style={styles.note}>{resolveError}</Text> : null}
              {suggestions.isSuccess && rows.length === 0 && provider !== "unavailable" ? (
                <Text style={styles.note}>No matching places found. Try a landmark, hospital, mall, or full address.</Text>
              ) : null}
              {rows.map((place) => (
                <Pressable
                  key={place.id}
                  accessibilityRole="button"
                  disabled={resolvingId != null}
                  onPress={() => void choosePrediction(place)}
                  style={styles.row}
                >
                  <MapPin color={colors.blue} size={16} strokeWidth={2} />
                  <View style={styles.copy}>
                    <Text style={styles.main} numberOfLines={1}>
                      {place.mainText}
                    </Text>
                    {place.secondaryText ? (
                      <Text style={styles.secondary} numberOfLines={1}>
                        {place.secondaryText}
                      </Text>
                    ) : null}
                    {place.category ? <Text style={styles.category}>{place.category}</Text> : null}
                  </View>
                  {resolvingId === place.id ? <ActivityIndicator color={colors.blue} /> : null}
                </Pressable>
              ))}
            </>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 4, alignSelf: "stretch" },
  field: {
    minHeight: layout.control,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: layout.gap,
  },
  fieldFocused: { borderColor: colors.blue },
  input: {
    flex: 1,
    minHeight: layout.control,
    color: colors.charcoal,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
    paddingVertical: 0,
    includeFontPadding: false,
  },
  panel: {
    marginTop: layout.tight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: layout.radius,
    backgroundColor: colors.white,
    paddingHorizontal: layout.gap,
    paddingVertical: 12,
    gap: layout.micro,
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
  },
  heading: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18, marginBottom: layout.micro },
  row: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  copy: { flex: 1, gap: 2, minWidth: 0 },
  main: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  secondary: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  category: { color: colors.blue, fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  note: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, paddingVertical: layout.tight },
  loading: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: layout.tight },
  clear: { minHeight: layout.hit, justifyContent: "center" },
  clearLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
});
