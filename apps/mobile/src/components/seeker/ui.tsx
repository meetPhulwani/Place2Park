import type { ReactNode } from "react";
import { Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, layout, tabBarClearance, type } from "../../constants/theme";
import { formatHourlyPrice } from "../../lib/money";
import { EmptyState, FilterChip, LoadingSkeleton, SearchBar, SectionHeader } from "../ui";

export { EmptyState, LoadingSkeleton, SearchBar, SectionHeader };
export { FilterChip as Chip };
export { LoadingSkeleton as SkeletonBlock };

export function Screen({
  children,
  scroll = false,
  refreshing = false,
  onRefresh,
  tabInset = false,
}: {
  children: ReactNode;
  scroll?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Extra space so a floating tab bar does not cover the last row (iOS only). */
  tabInset?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const needsTabClearance = tabInset && Platform.OS === "ios";
  // Android uses system/gesture bar insets; iOS floating pill needs extra clearance when tabInset is set.
  const bottomPad = needsTabClearance
    ? tabBarClearance(insets.bottom) + layout.tabBarContentGap
    : Math.max(insets.bottom, Platform.OS === "android" ? layout.tight : 0) + layout.gap;
  if (scroll) {
    return (
      <ScrollView
        style={styles.screen}
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + layout.gap, paddingBottom: bottomPad }]}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.blue} colors={[colors.blue]} /> : undefined}
      >
        {children}
      </ScrollView>
    );
  }
  return <View style={[styles.screen, { paddingTop: insets.top }]}>{children}</View>;
}

export function Header({
  title,
  subtitle,
  onBack,
  inset = false,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  inset?: boolean;
  action?: ReactNode;
}) {
  return (
    <View style={[styles.header, inset ? styles.headerInset : null]}>
      {onBack ? (
        <Pressable accessibilityRole="button" onPress={onBack} style={styles.back} hitSlop={8}>
          <Text style={styles.backLabel}>Back</Text>
        </Pressable>
      ) : null}
      <View style={styles.headerRow}>
        <Text style={[type.screen, styles.headerTitle]}>{title}</Text>
        {action ? <View style={styles.headerAction}>{action}</View> : null}
      </View>
      {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** Section title with an optional trailing control (Edit / Done). */
export function SectionToolbar({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <View style={styles.sectionToolbar}>
      <View style={styles.sectionToolbarCopy}>
        <Text style={type.section}>{title}</Text>
      </View>
      {action ? <View style={styles.sectionToolbarAction}>{action}</View> : null}
    </View>
  );
}

export function PriceText({ paise }: { paise: number }) {
  return <Text style={styles.price}>{formatHourlyPrice(paise)}</Text>;
}

export function RatingText({ average, count }: { average: number; count: number }) {
  if (count <= 0) return <Text style={styles.muted}>New</Text>;
  return <Text style={styles.rating}>{average.toFixed(1)} · {count}</Text>;
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.state}>
      <Text style={type.section}>Something went wrong</Text>
      <Text style={styles.stateBody}>{message}</Text>
      {onRetry ? (
        <Pressable accessibilityRole="button" onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryLabel}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Sheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, layout.gap) + layout.gap, maxHeight: "88%" }]}>
        <View style={styles.handle} />
        <Text style={type.section}>{title}</Text>
        <ScrollView keyboardShouldPersistTaps="handled" bounces={false} contentContainerStyle={styles.sheetBody}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

export function Cluster({ children }: { children: ReactNode }) {
  return <View style={styles.cluster}>{children}</View>;
}

export function TextCard({ title, body, children }: { title: string; body?: string; children?: ReactNode }) {
  return (
    <View style={styles.textCard}>
      <Text style={styles.textCardTitle}>{title}</Text>
      {body ? <Text style={styles.textCardBody}>{body}</Text> : null}
      {children}
    </View>
  );
}

export function ViewToggle({ mode, onChange }: { mode: "list" | "map"; onChange: (mode: "list" | "map") => void }) {
  return (
    <View style={styles.toggle}>
      <FilterChip label="List" selected={mode === "list"} onPress={() => onChange("list")} />
      <FilterChip label="Map" selected={mode === "map"} onPress={() => onChange("map")} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  scroll: { paddingHorizontal: layout.screen, gap: layout.gap },
  header: { paddingTop: layout.tight, paddingBottom: layout.tight, gap: layout.micro, alignSelf: "stretch" },
  headerInset: { paddingHorizontal: layout.screen },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headerTitle: { flex: 1, flexShrink: 1 },
  headerAction: { flexShrink: 0, minHeight: layout.hit, justifyContent: "center" },
  back: { minHeight: layout.hit, justifyContent: "center", alignSelf: "flex-start", marginBottom: 2 },
  backLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  headerSubtitle: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  sectionToolbar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: layout.hit,
  },
  sectionToolbarCopy: { flex: 1, justifyContent: "center" },
  sectionToolbarAction: { flexShrink: 0, minHeight: layout.hit, justifyContent: "center" },
  price: { color: colors.charcoal, fontFamily: fonts.bold, fontSize: 17 },
  rating: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 13 },
  muted: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13 },
  state: { paddingVertical: 28, gap: layout.tight, alignItems: "flex-start", alignSelf: "stretch" },
  stateBody: { color: colors.muted, fontFamily: fonts.regular, fontSize: 15, lineHeight: 22 },
  retry: { minHeight: layout.hit, justifyContent: "center" },
  retryLabel: { color: colors.blue, fontFamily: fonts.semibold, fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: "rgba(23, 28, 38, 0.4)" },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: layout.radius,
    borderTopRightRadius: layout.radius,
    paddingHorizontal: layout.screen,
    paddingTop: 12,
    gap: 12,
  },
  handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center" },
  sheetBody: { gap: 12, paddingBottom: 4 },
  toggle: { flexDirection: "row", alignItems: "center", gap: layout.tight },
  cluster: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: layout.tight },
  textCard: { borderWidth: 1, borderColor: colors.border, borderRadius: layout.radius, padding: layout.gap, gap: 6, backgroundColor: colors.white },
  textCardTitle: { color: colors.charcoal, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22 },
  textCardBody: { color: colors.muted, fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
});
