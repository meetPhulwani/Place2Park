import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { colors, fonts, layout } from "../../constants/theme";
import { holdExpired, type BookingSummary } from "../../lib/booking";
import { formatInr } from "../../lib/money";
import { StatusBadge } from "./controls";

export function BookingCard({ booking, onPress }: { booking: BookingSummary; onPress: () => void }) {
  const expired = holdExpired(booking.status, booking.expiresAt);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${booking.title}, view details`}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {booking.imageUrl ? (
        <Image source={{ uri: booking.imageUrl }} style={styles.photo} accessibilityIgnoresInvertColors />
      ) : (
        <View style={styles.photoFallback}>
          <Text style={styles.fallback}>No photo</Text>
        </View>
      )}
      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>{booking.title}</Text>
        <Text style={styles.meta}>{booking.code || "Reference pending"}</Text>
        <Text style={styles.meta}>{formatWhen(booking.start)} – {formatWhen(booking.end)}</Text>
        <StatusBadge status={booking.status} expired={expired} />
        <View style={styles.footer}>
          <Text style={styles.total}>{formatInr(booking.total)}</Text>
          <Text style={styles.details}>View details</Text>
        </View>
      </View>
    </Pressable>
  );
}

function formatWhen(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: layout.gap,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignSelf: "stretch",
  },
  pressed: { opacity: 0.96 },
  photo: { width: layout.thumb, height: layout.thumb, borderRadius: 12, backgroundColor: colors.soft },
  photoFallback: {
    width: layout.thumb,
    height: layout.thumb,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.soft,
  },
  fallback: { color: colors.muted, fontFamily: fonts.medium, fontSize: 11, textAlign: "center" },
  body: { flex: 1, gap: layout.micro, minWidth: 0 },
  title: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 16, lineHeight: 22 },
  meta: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  footer: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: layout.micro, gap: 12 },
  total: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 15, lineHeight: 20 },
  details: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18 },
});
