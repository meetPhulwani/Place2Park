import { useEffect, useState } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";
import { router, usePathname } from "expo-router";
import Building2 from "lucide-react-native/icons/building-2";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import LayoutDashboard from "lucide-react-native/icons/layout-dashboard";
import UserRound from "lucide-react-native/icons/user-round";
import Wallet from "lucide-react-native/icons/wallet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, layout, tabBarClearance } from "../../constants/theme";
import { PROVIDER_TAB_ITEMS } from "../../lib/provider-navigation";

const ICON_SIZE = 28;
const ICONS = {
  dashboard: LayoutDashboard,
  spaces: Building2,
  bookings: CalendarCheck,
  earnings: Wallet,
  profile: UserRound,
} as const;

/** iOS-only Provider bottom nav mapped to existing /(app)/host/* routes. */
export function ProviderPillBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  if (Platform.OS !== "ios") return null;
  const bottomPad = Math.max(insets.bottom, layout.tabBarBottomMin);
  const barHeight = tabBarClearance(insets.bottom);

  return (
    <View style={[styles.dock, { height: barHeight, paddingBottom: bottomPad }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {PROVIDER_TAB_ITEMS.map((item) => {
          const focused = item.match(pathname);
          const Icon = ICONS[item.key as keyof typeof ICONS] ?? LayoutDashboard;
          const color = focused ? colors.blue : colors.charcoal;
          return (
            <PillTab
              key={item.key}
              label={item.tabLabel}
              focused={focused}
              icon={<Icon color={color} size={ICON_SIZE} strokeWidth={2} />}
              onPress={() => {
                if (!focused) router.navigate(item.href);
              }}
            />
          );
        })}
      </View>
    </View>
  );
}

function PillTab({
  label,
  focused,
  icon,
  onPress,
}: {
  label: string;
  focused: boolean;
  icon: React.ReactNode;
  onPress: () => void;
}) {
  const [scale] = useState(() => new Animated.Value(focused ? 1.04 : 1));
  useEffect(() => {
    Animated.timing(scale, { toValue: focused ? 1.04 : 1, duration: 180, useNativeDriver: true }).start();
  }, [focused, scale]);
  return (
    <Pressable accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: focused }} onPress={onPress} style={styles.item}>
      <Animated.View style={[styles.itemInner, { transform: [{ scale }] }]}>{icon}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
    paddingHorizontal: layout.gap,
    backgroundColor: "transparent",
    zIndex: 20,
  },
  pill: {
    height: layout.tabBarHeight,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    backgroundColor: colors.white,
    paddingHorizontal: layout.tight,
    shadowColor: colors.charcoal,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 6,
  },
  item: { flex: 1, minHeight: layout.control, alignItems: "center", justifyContent: "center" },
  itemInner: { alignItems: "center", justifyContent: "center" },
});
