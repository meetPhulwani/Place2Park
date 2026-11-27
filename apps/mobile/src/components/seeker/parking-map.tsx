import { useEffect, useRef } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { isRunningInExpoGo } from "expo";
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { colors, fonts, layout } from "../../constants/theme";
import type { DeviceLocationPoint, ExplorePlace } from "../../lib/explore-location";
import { hasExploreDestination, isUsableCoordinate, mapFitPoints } from "../../lib/explore-location";
import type { ParkingMapMarker } from "../../lib/listings";
import { mapProviderChoice } from "../../lib/maps";
import { DESTINATION_FOCUS_LATITUDE_DELTA, DESTINATION_FOCUS_LONGITUDE_DELTA } from "../../lib/search";
import { mapsUnavailableMessage } from "../../lib/user-facing-errors";

export function ParkingMap({
  markers,
  center,
  selectedId = null,
  destination = null,
  currentLocation = null,
  showsUserLocation = false,
  onSelect,
}: {
  markers: ParkingMapMarker[];
  center: { lat: number; lng: number } | null;
  selectedId?: string | null;
  destination?: ExplorePlace | null;
  currentLocation?: DeviceLocationPoint | null;
  showsUserLocation?: boolean;
  onSelect: (id: string) => void;
}) {
  const mapRef = useRef<MapView>(null);
  const providerChoice = mapProviderChoice(Platform.OS, isRunningInExpoGo());
  const selected = markers.find((marker) => marker.id === selectedId) ?? null;
  const selectedLatitude = selected?.latitude;
  const selectedLongitude = selected?.longitude;
  const fitPoints = mapFitPoints(destination, currentLocation);
  const origin =
    (hasExploreDestination(destination) ? { lat: destination.lat, lng: destination.lng } : null) ??
    center ??
    (fitPoints[0] ? { lat: fitPoints[0].latitude, lng: fitPoints[0].longitude } : null) ??
    (markers[0] ? { lat: markers[0].latitude, lng: markers[0].longitude } : null);
  const region = origin
    ? {
        latitude: origin.lat,
        longitude: origin.lng,
        latitudeDelta: hasExploreDestination(destination) ? DESTINATION_FOCUS_LATITUDE_DELTA : 0.08,
        longitudeDelta: hasExploreDestination(destination) ? DESTINATION_FOCUS_LONGITUDE_DELTA : 0.08,
      }
    : null;

  useEffect(() => {
    if (selectedLatitude == null || selectedLongitude == null) return;
    mapRef.current?.animateToRegion(
      {
        latitude: selectedLatitude,
        longitude: selectedLongitude,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
      },
      350
    );
  }, [selectedLatitude, selectedLongitude]);

  // Zoom only after a destination is chosen — street-level framing on the Elite Blue pointer.
  // Do not fit GPS + destination together; that zooms out to city scale.
  useEffect(() => {
    if (!destination || !isUsableCoordinate(destination.lat, destination.lng)) return;
    mapRef.current?.animateToRegion(
      {
        latitude: destination.lat,
        longitude: destination.lng,
        latitudeDelta: DESTINATION_FOCUS_LATITUDE_DELTA,
        longitudeDelta: DESTINATION_FOCUS_LONGITUDE_DELTA,
      },
      420
    );
  }, [destination?.lat, destination?.lng, destination?.placeId, destination?.label]);

  if (providerChoice === "missing-key") {
    if ((globalThis as { __DEV__?: boolean }).__DEV__ === true) {
      const name = Platform.OS === "ios" ? "EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY" : "EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY";
      console.warn(`[place2park] Maps missing ${name} for this build.`);
    }
    return (
      <View style={styles.fallback}>
        <Text style={styles.title}>Maps unavailable</Text>
        <Text style={styles.body}>{mapsUnavailableMessage()}</Text>
      </View>
    );
  }
  if (!region) {
    return (
      <View style={styles.fallback}>
        <Text style={styles.title}>No map locations</Text>
        <Text style={styles.body}>These listings do not include map coordinates.</Text>
      </View>
    );
  }

  const showCustomDevice = Boolean(currentLocation);
  const accuracy = currentLocation?.accuracyMeters;

  return (
    <View style={styles.frame} collapsable={false}>
      <MapView
        ref={mapRef}
        style={styles.map}
        provider={providerChoice === "google" ? PROVIDER_GOOGLE : undefined}
        initialRegion={region}
        showsUserLocation={showsUserLocation && !showCustomDevice}
        showsMyLocationButton={false}
        toolbarEnabled={false}
      >
        {currentLocation ? (
          <>
            {accuracy != null && accuracy > 0 && accuracy < 400 ? (
              <Circle
                center={{ latitude: currentLocation.lat, longitude: currentLocation.lng }}
                radius={accuracy}
                strokeColor="rgba(198, 255, 0, 0.45)"
                fillColor="rgba(198, 255, 0, 0.12)"
              />
            ) : null}
            <Marker
              coordinate={{ latitude: currentLocation.lat, longitude: currentLocation.lng }}
              anchor={{ x: 0.5, y: 0.5 }}
              zIndex={4}
              tracksViewChanges
              accessibilityLabel="Current location"
            >
              <View collapsable={false} style={styles.deviceWrap}>
                <View style={styles.deviceHalo} />
                <View style={styles.devicePin}>
                  <View style={styles.deviceCore} />
                </View>
              </View>
            </Marker>
          </>
        ) : null}
        {destination ? (
          <Marker
            coordinate={{ latitude: destination.lat, longitude: destination.lng }}
            anchor={{ x: 0.5, y: 1 }}
            zIndex={3}
            tracksViewChanges
            accessibilityLabel={`Destination, ${destination.label}`}
          >
            <View collapsable={false} style={styles.destinationWrap}>
              <View style={styles.destinationHead}>
                <View style={styles.destinationInner} />
              </View>
              <View style={styles.destinationStem} />
              <View style={styles.destinationBase} />
            </View>
          </Marker>
        ) : null}
        {markers.map((marker) => {
          const isSelected = marker.id === selectedId;
          const unavailable = marker.available === false;
          return (
            <Marker
              key={marker.id}
              coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
              anchor={{ x: 0.5, y: 1 }}
              zIndex={isSelected ? 2 : 1}
              tracksViewChanges
              onPress={() => onSelect(marker.id)}
            >
              <View collapsable={false} accessibilityRole="button" accessibilityLabel={`${marker.title}, ${marker.priceLabel}`} style={styles.pinWrap}>
                <View style={[styles.pin, unavailable && styles.pinBusy, isSelected && styles.pinSelected]}>
                  <Text style={[styles.price, unavailable && styles.priceBusy, isSelected && styles.priceSelected]}>{marker.priceLabel}</Text>
                </View>
                <View style={[styles.stem, unavailable && styles.stemBusy, isSelected && styles.stemSelected]} />
                {isSelected ? <View style={styles.selectedDot} /> : null}
              </View>
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1, alignSelf: "stretch", width: "100%", minHeight: 220 },
  map: { flex: 1, width: "100%", minHeight: 220 },
  fallback: { minHeight: 220, borderRadius: layout.controlRadius, backgroundColor: colors.soft, alignItems: "flex-start", justifyContent: "center", padding: layout.screen, gap: layout.tight },
  title: { color: colors.charcoal, fontSize: 16, fontFamily: fonts.semibold },
  body: { color: colors.muted, fontSize: 14, lineHeight: 20, fontFamily: fonts.regular },
  pinWrap: { alignItems: "center" },
  pin: { minWidth: layout.control, paddingHorizontal: 10, paddingVertical: 6, borderRadius: layout.controlRadius, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.blue },
  pinBusy: { borderColor: colors.muted },
  pinSelected: { backgroundColor: colors.blue, borderColor: colors.blue },
  price: { color: colors.charcoal, fontSize: 13, fontFamily: fonts.bold, textAlign: "center" },
  priceBusy: { color: colors.muted },
  priceSelected: { color: colors.white },
  stem: { width: 2, height: 8, backgroundColor: colors.blue },
  stemBusy: { backgroundColor: colors.muted },
  stemSelected: { backgroundColor: colors.blue },
  selectedDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime, marginTop: 2 },
  destinationWrap: { alignItems: "center" },
  destinationHead: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.blue,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 3,
  },
  destinationInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  destinationStem: { width: 3, height: 10, backgroundColor: colors.blue, marginTop: -2 },
  destinationBase: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.blue,
    borderWidth: 2,
    borderColor: colors.white,
    marginTop: -5,
  },
  deviceWrap: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  deviceHalo: {
    position: "absolute",
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(198, 255, 0, 0.35)",
  },
  devicePin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.lime,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  deviceCore: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.charcoal },
});
