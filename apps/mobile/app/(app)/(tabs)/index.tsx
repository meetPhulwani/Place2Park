import { useEffect, useMemo, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { router, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import { fetchFavorites, searchParking, toggleFavorite } from "../../../src/api/parking";
import { BrandHeader } from "../../../src/components/brand-header";
import { ExploreFiltersButton, ExploreFiltersPanel } from "../../../src/components/seeker/explore-filters-panel";
import { ExploreScheduleBar } from "../../../src/components/seeker/explore-schedule";
import { ExploreSearch } from "../../../src/components/seeker/explore-search";
import { ListingCard } from "../../../src/components/seeker/listing-card";
import { ParkingMap } from "../../../src/components/seeker/parking-map";
import { Chip, EmptyState, ErrorState, Screen, SectionHeader, SkeletonBlock, ViewToggle } from "../../../src/components/seeker/ui";
import { colors, fonts, layout, type } from "../../../src/constants/theme";
import {
  WITHIN_5_KM,
  defaultExploreFilters,
  destinationSearchCenter,
  exploreContentMode,
  exploreSearchDraft,
  hasExploreDestination,
  isUsableCoordinate,
  nearbyGpsCenter,
  toggleBooleanFilter,
  toggleDistanceKm,
  toggleMinRating,
  toggleVehicleFilter,
  type DeviceLocationPoint,
  type ExploreFilters,
  type ExplorePlace,
} from "../../../src/lib/explore-location";
import { defaultExploreSchedule, exploreScheduleSearchWindow, type ExploreSchedule } from "../../../src/lib/explore-schedule";
import { subscribeExploreHomeRefresh } from "../../../src/lib/home-navigation";
import { greeting, homeSections, listPhase, markersFor, NEARBY_RADIUS_KM, nearbyListingPath, nearbyListings, selectedListing } from "../../../src/lib/listings";
import { formatHourlyPrice } from "../../../src/lib/money";
import { searchQuery } from "../../../src/lib/search";
import { useAuth } from "../../../src/services/auth-context";
import { useApiClient } from "../../../src/services/api";
import { readCurrentLocation } from "../../../src/services/device-location";
import { useExpireSession } from "../../../src/services/query";

export default function ExploreScreen() {
  const { state } = useAuth();
  const api = useApiClient();
  const queryClient = useQueryClient();
  const [deviceLocation, setDeviceLocation] = useState<DeviceLocationPoint | null>(null);
  const [destination, setDestination] = useState<ExplorePlace | null>(null);
  const [filters, setFilters] = useState<ExploreFilters>(defaultExploreFilters);
  const [filterDraft, setFilterDraft] = useState<ExploreFilters>(defaultExploreFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [schedule, setSchedule] = useState<ExploreSchedule>(defaultExploreSchedule);
  const [locationMessage, setLocationMessage] = useState<string | null>(null);
  const [locating, setLocating] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [canOpenSettings, setCanOpenSettings] = useState(false);
  const [mode, setMode] = useState<"list" | "map">("list");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const name = state.status === "signed-in" ? state.user.name : "";

  const destinationChosen = hasExploreDestination(destination);
  const destinationCenter = useMemo(() => destinationSearchCenter(destination), [destination]);
  const gpsCenter = useMemo(() => nearbyGpsCenter(deviceLocation), [deviceLocation]);
  const contentMode = exploreContentMode(destinationChosen, mode);

  const scheduleWindow = useMemo(() => exploreScheduleSearchWindow(schedule), [schedule]);
  const scheduleError = scheduleWindow && "error" in scheduleWindow ? scheduleWindow.error : null;
  const scheduleParams = scheduleWindow && "start" in scheduleWindow ? scheduleWindow : null;

  const destinationDraft = useMemo(
    () => (destinationCenter ? exploreSearchDraft(destinationCenter, filters, scheduleParams) : null),
    [destinationCenter, filters, scheduleParams]
  );
  const nearbyDraft = useMemo(
    () => (gpsCenter && !destinationChosen ? exploreSearchDraft(gpsCenter, filters, scheduleParams) : null),
    [gpsCenter, destinationChosen, filters, scheduleParams]
  );
  const destinationQuery = destinationDraft ? searchQuery(destinationDraft) : "";
  const nearbyQuery = nearbyDraft ? searchQuery(nearbyDraft) : "";

  const destinationResults = useQuery({
    queryKey: ["explore", "destination", destinationQuery],
    enabled: Boolean(destinationQuery),
    staleTime: 60_000,
    queryFn: () => searchParking(api, destinationQuery),
  });
  const nearbyResults = useQuery({
    queryKey: ["explore", "nearby", nearbyQuery],
    enabled: Boolean(nearbyQuery),
    staleTime: 60_000,
    queryFn: () => searchParking(api, nearbyQuery),
  });
  const saved = useQuery({ queryKey: ["favorites"], queryFn: () => fetchFavorites(api) });
  useExpireSession(destinationResults.error ?? nearbyResults.error ?? saved.error);
  const save = useMutation({
    mutationFn: (spaceId: string) => toggleFavorite(api, spaceId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ["favorites"] }),
  });

  async function chooseCurrentLocation() {
    setLocating(true);
    setLocationMessage(null);
    const result = await readCurrentLocation();
    setLocating(false);
    if (!result.ok) {
      setCanOpenSettings(result.access === "blocked");
      setLocationMessage(result.message);
      return result;
    }
    if (!isUsableCoordinate(result.lat, result.lng)) {
      setLocationMessage("Couldn't read your location. Try again.");
      return { ok: false as const, access: "granted" as const, message: "Couldn't read your location. Try again." };
    }
    setCanOpenSettings(false);
    setDeviceLocation({
      lat: result.lat,
      lng: result.lng,
      accuracyMeters: result.accuracyMeters,
    });
    return result;
  }

  useEffect(() => {
    let active = true;
    void readCurrentLocation().then((result) => {
      if (!active) return;
      setLocating(false);
      if (!result.ok) {
        setCanOpenSettings(result.access === "blocked");
        setLocationMessage(result.message);
        return;
      }
      if (!isUsableCoordinate(result.lat, result.lng)) {
        setLocationMessage("Couldn't read your location. Try again.");
        return;
      }
      setCanOpenSettings(false);
      setLocationMessage(null);
      setDeviceLocation({
        lat: result.lat,
        lng: result.lng,
        accuracyMeters: result.accuracyMeters,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  async function refreshNearby() {
    setRefreshing(true);
    await chooseCurrentLocation();
    await queryClient.invalidateQueries({ queryKey: ["explore"] });
    await queryClient.refetchQueries({ queryKey: ["explore"], type: "all" });
    setRefreshing(false);
  }

  useEffect(() => {
    return subscribeExploreHomeRefresh(() => {
      void (async () => {
        setRefreshing(true);
        const result = await readCurrentLocation();
        if (result.ok && isUsableCoordinate(result.lat, result.lng)) {
          setCanOpenSettings(false);
          setLocationMessage(null);
          setDeviceLocation({
            lat: result.lat,
            lng: result.lng,
            accuracyMeters: result.accuracyMeters,
          });
        } else if (!result.ok) {
          setCanOpenSettings(result.access === "blocked");
          setLocationMessage(result.message);
        }
        await queryClient.invalidateQueries({ queryKey: ["explore"] });
        await queryClient.refetchQueries({ queryKey: ["explore"], type: "all" });
        setRefreshing(false);
      })();
    });
  }, [queryClient]);

  function selectDestination(place: ExplorePlace) {
    if (!isUsableCoordinate(place.lat, place.lng)) return;
    setDestination(place);
    setSelectedId(null);
    setMode("map");
    setFiltersOpen(false);
    setFilterDraft(filters);
  }

  function clearDestination() {
    setDestination(null);
    setSelectedId(null);
  }

  function openFilters() {
    if (filtersOpen) {
      setFiltersOpen(false);
      return;
    }
    setFilterDraft(filters);
    setFiltersOpen(true);
  }

  function applyFilters() {
    setFilters(filterDraft);
    setFiltersOpen(false);
  }

  function clearFilters() {
    const cleared = defaultExploreFilters();
    setFilterDraft(cleared);
    setFilters(cleared);
    setFiltersOpen(false);
  }

  const destinationSpaces = homeSections(nearbyListings(destinationResults.data?.results ?? []));
  const nearbySpaces = homeSections(nearbyListings(nearbyResults.data?.results ?? []));
  const activeSpaces = destinationChosen ? destinationSpaces : nearbySpaces;
  const activeQuery = destinationChosen ? destinationResults : nearbyResults;
  const selected = selectedListing(activeSpaces.nearby, selectedId);
  const resultsPhase = listPhase(
    activeQuery.isPending ? "pending" : activeQuery.isError ? "error" : "success",
    activeSpaces.nearby.length
  );
  const nearbyPhase =
    gpsCenter == null
      ? "idle"
      : listPhase(nearbyResults.isPending ? "pending" : nearbyResults.isError ? "error" : "success", nearbySpaces.nearby.length);
  const savedIds = new Set((saved.data ?? []).map((space) => space.id));
  const placeLabel = destinationChosen
    ? destination!.label
    : gpsCenter
      ? "Parking near your current location"
      : "Search a destination to find parking";
  const radiusLabel = filters.maxDistanceKm === WITHIN_5_KM ? "5 km" : `${NEARBY_RADIUS_KM} km`;

  return (
    <Screen scroll tabInset refreshing={refreshing} onRefresh={() => void refreshNearby()}>
      <BrandHeader />
      <Text style={styles.greeting}>{greeting(name, new Date().getHours())}</Text>
      <Text style={styles.place}>{placeLabel}</Text>
      <ExploreSearch
        selectedLabel={destinationChosen ? destination!.label : ""}
        onSelectPlace={selectDestination}
        onClearPlace={clearDestination}
      />

      {!destinationChosen ? (
        <View style={styles.row}>
          <Chip
            label={locating ? "Finding you" : "Current Location"}
            selected={gpsCenter != null}
            onPress={() => void chooseCurrentLocation()}
          />
          <Chip
            label="Car"
            selected={filters.vehicleType === "CAR"}
            onPress={() => setFilters((current) => ({ ...current, vehicleType: toggleVehicleFilter(current.vehicleType, "CAR") }))}
          />
          <Chip
            label="Bike"
            selected={filters.vehicleType === "BIKE"}
            onPress={() => setFilters((current) => ({ ...current, vehicleType: toggleVehicleFilter(current.vehicleType, "BIKE") }))}
          />
          <Chip
            label="Covered"
            selected={filters.covered}
            onPress={() => setFilters((current) => ({ ...current, covered: toggleBooleanFilter(current.covered) }))}
          />
          <Chip
            label="EV Charging"
            selected={filters.ev}
            onPress={() => setFilters((current) => ({ ...current, ev: toggleBooleanFilter(current.ev) }))}
          />
          <Chip
            label="4+ Rating"
            selected={filters.minRating === 4}
            onPress={() => setFilters((current) => ({ ...current, minRating: toggleMinRating(current.minRating, 4) }))}
          />
          <Chip
            label="Within 5 km"
            selected={filters.maxDistanceKm === WITHIN_5_KM}
            onPress={() => setFilters((current) => ({ ...current, maxDistanceKm: toggleDistanceKm(current.maxDistanceKm, WITHIN_5_KM) }))}
          />
        </View>
      ) : null}

      {locationMessage && !destinationChosen ? <Text style={styles.note}>{locationMessage}</Text> : null}
      {canOpenSettings && !destinationChosen ? (
        <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()} style={styles.settings}>
          <Text style={styles.settingsLabel}>Open location settings</Text>
        </Pressable>
      ) : null}

      {destinationChosen ? (
        <>
          <ExploreScheduleBar schedule={schedule} message={scheduleError} onChange={setSchedule} />
          <View style={styles.toolbar}>
            <ExploreFiltersButton open={filtersOpen} filters={filters} onToggle={openFilters} />
            <ViewToggle mode={mode} onChange={setMode} />
          </View>
          {filtersOpen ? (
            <ExploreFiltersPanel draft={filterDraft} onChange={setFilterDraft} onApply={applyFilters} onClear={clearFilters} />
          ) : null}
          <SectionHeader title="Parking near destination" subtitle={`Within ${radiusLabel}`} />
          {resultsPhase === "loading" ? <SkeletonBlock /> : null}
          {resultsPhase === "error" ? (
            <ErrorState message="Parking around this destination could not be loaded." onRetry={() => void destinationResults.refetch()} />
          ) : null}
          {resultsPhase === "empty" ? (
            <EmptyState title="No parking nearby" body={`There are no bookable spaces within ${radiusLabel}. Try another destination, or clear a filter.`} />
          ) : null}
          {contentMode === "destination-map" ? (
            <View style={styles.map}>
              <ParkingMap
                markers={resultsPhase === "results" ? markersFor(destinationSpaces.nearby) : []}
                center={destinationCenter}
                destination={destination}
                currentLocation={deviceLocation}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
              {selected && resultsPhase === "results" ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${selected.title}`}
                  onPress={() => router.push(nearbyListingPath(selected.id) as Href)}
                  style={styles.mapPreview}
                >
                  <View style={styles.mapPreviewCopy}>
                    <Text style={styles.mapPreviewTitle} numberOfLines={1}>{selected.title}</Text>
                    <Text style={styles.mapPreviewMeta} numberOfLines={1}>
                      {formatHourlyPrice(selected.pricePerHour)}
                      {selected.available === true ? " · Available" : selected.available === false ? " · Busy for that time" : ""}
                    </Text>
                  </View>
                  <Text style={styles.mapPreviewAction}>View</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}
          {contentMode === "destination-list" && resultsPhase === "results"
            ? destinationSpaces.nearby.map((space) => (
                <ListingCard
                  key={space.id}
                  space={space}
                  saved={savedIds.has(space.id)}
                  onPress={() => router.push(nearbyListingPath(space.id) as Href)}
                  onToggleSaved={() => save.mutate(space.id)}
                />
              ))
            : null}
        </>
      ) : (
        <>
          <SectionHeader title="Parking near you" subtitle={`Within ${filters.maxDistanceKm === WITHIN_5_KM ? "5" : String(NEARBY_RADIUS_KM)} km of your current location`} />
          {locating && gpsCenter == null ? <SkeletonBlock /> : null}
          {!locating && gpsCenter == null && locationMessage ? <EmptyState title="Parking near you" body={locationMessage} /> : null}
          {!locating && gpsCenter == null ? (
            <Pressable accessibilityRole="button" onPress={() => void chooseCurrentLocation()} style={styles.settings}>
              <Text style={styles.settingsLabel}>Use current location</Text>
            </Pressable>
          ) : null}
          {nearbyPhase === "loading" ? <SkeletonBlock /> : null}
          {nearbyPhase === "error" ? <ErrorState message="Nearby parking could not be loaded." onRetry={() => void refreshNearby()} /> : null}
          {nearbyPhase === "empty" ? (
            <EmptyState title="No parking nearby" body="There are no bookable spaces within range. Adjust a quick filter, or search a destination." />
          ) : null}
          {nearbyPhase === "results"
            ? nearbySpaces.nearby.map((space) => (
                <ListingCard
                  key={space.id}
                  space={space}
                  saved={savedIds.has(space.id)}
                  onPress={() => router.push(nearbyListingPath(space.id) as Href)}
                  onToggleSaved={() => save.mutate(space.id)}
                />
              ))
            : null}
          {nearbySpaces.recommended.length > 0 ? (
            <>
              <SectionHeader title="Highly rated nearby" />
              {nearbySpaces.recommended.map((space) => (
                <ListingCard
                  key={space.id}
                  space={space}
                  saved={savedIds.has(space.id)}
                  onPress={() => router.push(nearbyListingPath(space.id) as Href)}
                  onToggleSaved={() => save.mutate(space.id)}
                />
              ))}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  greeting: type.screen,
  place: { color: colors.muted, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  row: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: layout.tight },
  note: { color: colors.charcoal, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  settings: { minHeight: layout.hit, justifyContent: "center", alignSelf: "flex-start" },
  settingsLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  toolbar: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" },
  map: {
    height: 420,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: Platform.OS === "ios" ? "hidden" : "visible",
    position: "relative",
    alignSelf: "stretch",
  },
  mapPreview: {
    position: "absolute",
    left: 12,
    right: 12,
    bottom: 12,
    minHeight: layout.row,
    borderRadius: layout.controlRadius,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  mapPreviewCopy: { flex: 1, gap: layout.micro, minWidth: 0 },
  mapPreviewTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  mapPreviewMeta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  mapPreviewAction: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
});
