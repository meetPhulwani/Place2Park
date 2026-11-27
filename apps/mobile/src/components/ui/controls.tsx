import { useEffect, useState, type ReactNode } from "react";
import { Animated, Image, Pressable, StyleSheet, Text, View } from "react-native";
import Search from "lucide-react-native/icons/search";
import { colors, fonts, layout, type } from "../../constants/theme";
import type { BookingStatus } from "../../lib/booking";
import { mediaUrl } from "../../lib/media-url";
import { PrimaryButton } from "../button";

const STATUS_LABEL: Record<BookingStatus, string> = {
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  ACTIVE: "Active",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
  EXPIRED: "Expired",
};

export function SearchBar({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="search"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.search, pressed && styles.pressed]}
    >
      <Search color={colors.charcoal} size={18} strokeWidth={2} />
      <Text style={styles.searchLabel}>{label}</Text>
    </Pressable>
  );
}

export function FilterChip({ label, selected, onPress }: { label: string; selected?: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(selected) }}
      onPress={onPress}
      android_ripple={{ color: colors.soft }}
      style={({ pressed }) => [styles.chip, selected && styles.chipOn, pressed && styles.pressed]}
    >
      <Text style={[styles.chipLabel, selected && styles.chipLabelOn]}>{label}</Text>
    </Pressable>
  );
}

export function StatusBadge({ status, expired = false }: { status: BookingStatus; expired?: boolean }) {
  const emphasized = status === "CONFIRMED" || status === "ACTIVE";
  return (
    <View style={styles.badge} accessibilityRole="text" accessibilityLabel={`${STATUS_LABEL[status]}${expired ? ", hold expired" : ""}`}>
      {status === "ACTIVE" ? <View style={styles.limeDot} /> : null}
      <Text style={[styles.badgeText, emphasized && styles.badgeEmphasis, !emphasized && status !== "PENDING" && styles.badgeMuted]}>
        {STATUS_LABEL[status]}
      </Text>
      {expired ? <Text style={styles.badgeMuted}> · Hold expired</Text> : null}
    </View>
  );
}

export function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.section}>
      <Text style={type.section}>{title}</Text>
      {subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function EmptyState({
  title,
  body,
  action,
  icon,
}: {
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
  icon?: ReactNode;
}) {
  return (
    <View style={styles.state}>
      {icon ? <View style={styles.illustration}>{icon}</View> : null}
      <Text style={type.section}>{title}</Text>
      <Text style={styles.stateBody}>{body}</Text>
      {action ? <PrimaryButton label={action.label} onPress={action.onPress} /> : null}
    </View>
  );
}

export function LoadingSkeleton() {
  const [opacity] = useState(() => new Animated.Value(0.55));
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return (
    <Animated.View style={[styles.skeletonCard, { opacity }]}>
      <View style={styles.skeletonPhoto} />
      <View style={styles.skeletonLine} />
      <View style={[styles.skeletonLine, styles.skeletonShort]} />
    </Animated.View>
  );
}

export function ProfileHeader({ name, email, role, image }: { name: string; email: string; role: string; image?: string | null }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("") || "P";
  const photo = mediaUrl(image);
  return (
    <View style={styles.profile}>
      <View style={styles.avatar} accessibilityLabel={`${name} profile`}>
        {photo ? (
          <Image source={{ uri: photo }} style={styles.avatarImage} accessibilityIgnoresInvertColors />
        ) : (
          <Text style={styles.initials}>{initials}</Text>
        )}
      </View>
      <View style={styles.profileCopy}>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        <Text style={styles.email} numberOfLines={1}>{email}</Text>
        <Text style={styles.role}>{role}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    minHeight: layout.control,
    borderRadius: layout.radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: layout.gap,
    alignSelf: "stretch",
  },
  searchLabel: {
    flex: 1,
    color: colors.charcoal,
    fontFamily: fonts.medium,
    fontSize: 15,
    lineHeight: 20,
  },
  pressed: { opacity: 0.94 },
  chip: {
    alignSelf: "flex-start",
    minHeight: layout.hit,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.white,
  },
  chipOn: { borderColor: colors.blue, backgroundColor: colors.white },
  chipLabel: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 14, lineHeight: 18 },
  chipLabelOn: { color: colors.blue },
  badge: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 20 },
  limeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.lime },
  badgeText: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 12, lineHeight: 16 },
  badgeEmphasis: { color: colors.blue },
  badgeMuted: { color: colors.muted, fontFamily: fonts.medium, fontSize: 12, lineHeight: 16 },
  section: { gap: layout.micro, alignSelf: "stretch" },
  sectionSubtitle: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  state: { paddingVertical: 28, gap: 10, alignItems: "flex-start", alignSelf: "stretch" },
  illustration: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stateBody: { color: colors.muted, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  skeletonCard: { gap: 10, padding: layout.gap, borderRadius: layout.radius, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  skeletonPhoto: { height: 140, borderRadius: 12, backgroundColor: colors.soft },
  skeletonLine: { height: 14, borderRadius: 7, backgroundColor: colors.soft },
  skeletonShort: { width: "42%" },
  profile: { flexDirection: "row", gap: layout.gap, alignItems: "center", alignSelf: "stretch" },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: { width: 72, height: 72 },
  initials: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 22 },
  profileCopy: { flex: 1, gap: layout.micro, minWidth: 0 },
  name: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 22, lineHeight: 28 },
  email: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  role: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 13, lineHeight: 18, marginTop: 2 },
});
