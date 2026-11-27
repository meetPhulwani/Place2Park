import { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Heart from "lucide-react-native/icons/heart";
import Star from "lucide-react-native/icons/star";
import { colors, fonts, layout } from "../../constants/theme";
import { amenityLabels, formatDistance, vehicleLabels } from "../../lib/listings";
import { formatHourlyPrice } from "../../lib/money";
import type { SpaceSummary } from "../../types/listing";

export function ParkingCard({
  space,
  selected,
  saved,
  onPress,
  onToggleSaved,
}: {
  space: SpaceSummary;
  selected?: boolean;
  saved?: boolean;
  onPress: () => void;
  onToggleSaved?: () => void;
}) {
  const vehicles = vehicleLabels(space.vehicleTypes);
  const amenities = amenityLabels(space).filter((label) => label !== "Verified");
  const meta = [vehicles.join(" · "), formatDistance(space.distanceKm) ?? ""].filter(Boolean).join("  ");
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={space.title}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.card, selected && styles.selected, pressed && styles.pressed]}
    >
      <View>
        {space.imageUrl ? (
          <Image source={{ uri: space.imageUrl }} style={styles.photo} accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.photoFallback}>
            <Text style={styles.fallback}>No photo</Text>
          </View>
        )}
        {onToggleSaved || saved ? (
          <FavouriteButton saved={Boolean(saved)} onPress={onToggleSaved} />
        ) : null}
      </View>
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>{space.title}</Text>
        <Text style={styles.location} numberOfLines={1}>{space.displayLocation || "Location unavailable"}</Text>
        <View style={styles.row}>
          <Text style={styles.price}>{formatHourlyPrice(space.pricePerHour)}</Text>
          <Rating average={space.ratingAvg} count={space.ratingCount} />
        </View>
        {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        <Availability available={space.available} />
        {amenities.length > 0 || space.verified ? (
          <Text style={styles.meta}>
            {amenities.join(" · ")}
            {amenities.length > 0 && space.verified ? " · " : ""}
            {space.verified ? <Text style={styles.verified}>Verified</Text> : null}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

function Rating({ average, count }: { average: number; count: number }) {
  if (count <= 0) return <Text style={styles.meta}>New</Text>;
  return (
    <View style={styles.rating}>
      <Star color={colors.charcoal} size={13} strokeWidth={2} />
      <Text style={styles.ratingText}>{average.toFixed(1)} · {count}</Text>
    </View>
  );
}

function Availability({ available }: { available: boolean | null | undefined }) {
  if (available === true) {
    return (
      <View style={styles.rating}>
        <View style={styles.dot} />
        <Text style={styles.meta}>Available</Text>
      </View>
    );
  }
  if (available === false) return <Text style={styles.meta}>Busy for that time</Text>;
  return null;
}

function FavouriteButton({ saved, onPress }: { saved: boolean; onPress?: () => void }) {
  const [scale] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    Animated.sequence([
      Animated.timing(scale, { toValue: 1.16, duration: 110, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 110, useNativeDriver: true }),
    ]).start();
  }, [saved, scale]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={saved ? "Remove from saved" : "Save parking"}
      accessibilityState={{ selected: saved }}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={8}
      style={styles.heart}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Heart color={saved ? colors.charcoal : colors.muted} fill={saved ? colors.charcoal : "transparent"} size={18} strokeWidth={2} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
    backgroundColor: colors.white,
    alignSelf: "stretch",
  },
  selected: { borderColor: colors.blue },
  pressed: { opacity: 0.96 },
  photo: { height: 168, width: "100%", backgroundColor: colors.soft },
  photoFallback: { height: 168, alignItems: "center", justifyContent: "center", backgroundColor: colors.soft },
  fallback: { color: colors.muted, fontFamily: fonts.medium, fontSize: 13 },
  heart: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { padding: layout.gap, gap: 6 },
  title: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  location: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6, gap: 12 },
  price: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 17, lineHeight: 22 },
  rating: { flexDirection: "row", alignItems: "center", gap: layout.micro },
  ratingText: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  verified: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
});
