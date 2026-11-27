import { Image, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router, useLocalSearchParams, type Href } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchListing, toggleFavorite } from "../../../src/api/parking";
import { Button } from "../../../src/components/button";
import { ParkingMap } from "../../../src/components/seeker/parking-map";
import { ErrorState, Header, PriceText, RatingText, Screen, SkeletonBlock } from "../../../src/components/seeker/ui";
import { colors, fonts, layout, type } from "../../../src/constants/theme";
import { markersFor } from "../../../src/lib/listings";
import { useApiClient } from "../../../src/services/api";
import { useExpireSession } from "../../../src/services/query";

export default function ListingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listingId = Array.isArray(id) ? id[0] : id;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const api = useApiClient();
  const queryClient = useQueryClient();
  const listing = useQuery({
    queryKey: ["listing", listingId],
    enabled: Boolean(listingId),
    queryFn: () => fetchListing(api, listingId ?? ""),
  });
  useExpireSession(listing.error);
  const save = useMutation({
    mutationFn: () => toggleFavorite(api, listingId ?? ""),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["listing", listingId] });
      void queryClient.invalidateQueries({ queryKey: ["favorites"] });
    },
  });
  const space = listing.data;

  return (
    <Screen>
      <Header inset title={space?.title ?? "Parking"} onBack={() => router.back()} />
      {listing.isPending ? <View style={styles.pad}><SkeletonBlock /></View> : null}
      {listing.isError ? <View style={styles.pad}><ErrorState message="This listing could not be loaded." onRetry={() => void listing.refetch()} /></View> : null}
      {space ? (
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} keyboardShouldPersistTaps="handled">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gallery}>
            {space.images.length === 0 ? (
              <View style={styles.photoFallback}><Text style={styles.fallback}>No photo</Text></View>
            ) : (
              space.images.map((image) => <Image key={image.url} source={{ uri: image.url }} style={[styles.photo, { width: width - layout.screen * 2 }]} accessibilityLabel={image.alt || space.title} />)
            )}
          </ScrollView>
          <Text style={type.note}>{space.displayLocation}</Text>
          {space.address ? <Text style={type.body}>{space.address}</Text> : null}
          <View style={styles.row}>
            <PriceText paise={space.pricePerHour} />
            <RatingText average={space.ratingAvg} count={space.ratingCount} />
          </View>
          {space.description ? <Text style={type.body}>{space.description}</Text> : null}
          <Text style={styles.meta}>{[space.spaceType, space.propertyType, space.level, space.covered ? "Covered" : "Open to the sky"].filter(Boolean).join(" · ")}</Text>
          {space.vehicleTypes.length > 0 ? <Text style={styles.meta}>Vehicles: {space.vehicleTypes.join(", ")}</Text> : null}
          {space.lengthFt || space.widthFt || space.heightFt ? (
            <Text style={styles.meta}>
              Size: {[space.lengthFt ? `${space.lengthFt} ft long` : "", space.widthFt ? `${space.widthFt} ft wide` : "", space.heightFt ? `${space.heightFt} ft high` : ""].filter(Boolean).join(", ")}
            </Text>
          ) : null}
          {space.vehicleSizeNotes ? <Text style={type.body}>{space.vehicleSizeNotes}</Text> : null}
          {space.amenities.length > 0 ? <Text style={styles.meta}>{space.amenities.join(" · ")}</Text> : null}
          {space.accessInstructions ? <Text style={type.body}>{space.accessInstructions}</Text> : null}
          {space.rules.map((rule) => (
            <Text key={rule} style={type.body}>{rule}</Text>
          ))}
          <Text style={type.card}>{space.hostName}</Text>
          {space.latitude != null && space.longitude != null ? (
            <View style={styles.map}>
              <ParkingMap
                markers={markersFor([space])}
                center={{ lat: space.latitude, lng: space.longitude }}
                selectedId={space.id}
                onSelect={() => undefined}
              />
            </View>
          ) : null}
          {space.reviews.map((review) => (
            <View key={review.id} style={styles.review}>
              <Text style={styles.meta}>{review.author} · {review.rating.toFixed(1)}</Text>
              {review.comment ? <Text style={type.body}>{review.comment}</Text> : null}
            </View>
          ))}
          <Button label={space.isFavorite ? "Saved" : "Save"} variant="secondary" loading={save.isPending} onPress={() => save.mutate()} />
          <Button label="Continue to booking" onPress={() => router.push({ pathname: "/(app)/book/[id]", params: { id: space.id } } as unknown as Href)} />
        </ScrollView>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: layout.screen },
  content: { paddingHorizontal: layout.screen, gap: layout.gap, alignSelf: "stretch" },
  gallery: { gap: layout.tight },
  photo: { height: layout.photo, borderRadius: layout.radius, backgroundColor: colors.soft },
  photoFallback: { width: "100%", height: layout.photo, borderRadius: layout.radius, backgroundColor: colors.soft, alignItems: "center", justifyContent: "center" },
  fallback: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
  meta: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 20 },
  map: { height: 220, borderRadius: layout.radius, overflow: "hidden", alignSelf: "stretch" },
  review: { gap: layout.micro, paddingTop: layout.tight },
});
