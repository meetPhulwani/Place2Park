import { useState, type ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import ChevronRight from "lucide-react-native/icons/chevron-right";
import { colors, fonts, layout } from "../../constants/theme";
import { amenityLabels, vehicleLabels } from "../../lib/listings";
import { listingRejectionMessage, listingStatusLabel, type HostListing } from "../../lib/marketplace";
import { formatHourlyPrice } from "../../lib/money";

export function HostListingCard({
  listing,
  onPress,
  actions,
}: {
  listing: HostListing;
  onPress: () => void;
  actions?: ReactNode;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const location = [listing.locality || listing.area, listing.city].filter(Boolean).join(", ");
  const vehicles = vehicleLabels(listing.vehicleTypes);
  const amenities = amenityLabels({
    covered: listing.covered,
    evCharging: listing.evCharging,
    cctv: listing.cctv,
    verified: false,
  }).slice(0, 2);
  const metaParts = [vehicles.join(" · "), amenities.join(" · ")].filter(Boolean);
  const rejection = listingRejectionMessage(listing.status, listing.rejectionReason);
  const showImage = Boolean(listing.imageUrl) && !imageFailed;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, open listing`}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.row}>
        {showImage ? (
          <Image
            source={{ uri: listing.imageUrl! }}
            style={styles.thumb}
            resizeMode="cover"
            accessibilityIgnoresInvertColors
            onError={() => setImageFailed(true)}
          />
        ) : (
          <View style={styles.thumbFallback} accessibilityLabel="No photo">
            <Text style={styles.fallback}>No photo</Text>
          </View>
        )}
        <View style={styles.body}>
          <View style={styles.titleRow}>
            <Text style={styles.title} numberOfLines={2}>
              {listing.title}
            </Text>
            <ChevronRight color={colors.muted} size={18} strokeWidth={2} />
          </View>
          {location ? (
            <Text style={styles.meta} numberOfLines={1}>
              {location}
            </Text>
          ) : null}
          <Text style={styles.price}>{formatHourlyPrice(listing.pricePerHour)}</Text>
          <Text style={styles.status} numberOfLines={1}>
            {listingStatusLabel(listing.status)}
          </Text>
          {metaParts.length > 0 ? (
            <Text style={styles.meta} numberOfLines={1}>
              {metaParts.join(" · ")}
            </Text>
          ) : null}
          {rejection ? (
            <Text style={styles.reject} numberOfLines={2}>
              {rejection}
            </Text>
          ) : null}
        </View>
      </View>
      {actions ? (
        <View
          style={styles.actions}
          onStartShouldSetResponder={() => true}
          onTouchEnd={(e) => e.stopPropagation()}
        >
          {actions}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    alignSelf: "stretch",
    backgroundColor: colors.white,
    borderColor: colors.border,
    borderRadius: layout.radius,
    borderWidth: 1,
    padding: layout.gap,
    gap: layout.tight,
    shadowColor: colors.black,
    shadowOpacity: 0.04,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  pressed: { opacity: 0.96 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  thumb: {
    width: layout.thumb,
    height: layout.thumb,
    borderRadius: 12,
    backgroundColor: colors.soft,
  },
  thumbFallback: {
    width: layout.thumb,
    height: layout.thumb,
    borderRadius: 12,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  fallback: { color: colors.muted, fontFamily: fonts.medium, fontSize: 11, textAlign: "center" },
  body: { flex: 1, minWidth: 0, gap: layout.micro },
  titleRow: { flexDirection: "row", alignItems: "flex-start", gap: 4 },
  title: { flex: 1, color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  price: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  status: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  reject: { color: colors.danger, fontFamily: fonts.regular, fontSize: 12, lineHeight: 16 },
  actions: { alignSelf: "stretch" },
});
