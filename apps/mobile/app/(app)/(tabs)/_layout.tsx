import { useEffect, useState, type ReactNode } from "react";
import { Animated, Platform, Pressable, StyleSheet, View } from "react-native";
import { Tabs } from "expo-router";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import Compass from "lucide-react-native/icons/compass";
import Heart from "lucide-react-native/icons/heart";
import UserRound from "lucide-react-native/icons/user-round";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, layout, tabBarClearance } from "../../../src/constants/theme";

const ICON_SIZE = 28;

export default function SeekerTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, layout.tabBarBottomMin);
  const barHeight = tabBarClearance(insets.bottom);
  const isAndroid = Platform.OS === "android";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.blue,
        tabBarInactiveTintColor: colors.charcoal,
        sceneStyle: { backgroundColor: colors.white },
        tabBarStyle: isAndroid
          ? { display: "none", height: 0 }
          : {
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: barHeight,
              backgroundColor: "transparent",
              borderTopWidth: 0,
              elevation: 0,
              shadowOpacity: 0,
            },
      }}
      tabBar={isAndroid ? () => null : (props) => <PillTabBar {...props} bottomPad={bottomPad} barHeight={barHeight} />}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Explore",
          tabBarIcon: ({ color }) => <Compass color={color} size={ICON_SIZE} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="saved"
        options={{
          title: "Saved",
          tabBarIcon: ({ color }) => <Heart color={color} size={ICON_SIZE} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: "Bookings",
          tabBarIcon: ({ color }) => <CalendarCheck color={color} size={ICON_SIZE} strokeWidth={2} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Profile",
          tabBarIcon: ({ color }) => <UserRound color={color} size={ICON_SIZE} strokeWidth={2} />,
        }}
      />
    </Tabs>
  );
}

type TabEvent = { type: "tabPress"; target: string; canPreventDefault: true } | { type: "tabLongPress"; target: string };

function tabPressPrevented(event: unknown) {
  return typeof event === "object" && event !== null && "defaultPrevented" in event && event.defaultPrevented === true;
}

type PillBarProps = {
  state: { index: number; routes: { key: string; name: string }[] };
  descriptors: Record<string, { options: { title?: string; tabBarIcon?: (props: { focused: boolean; color: string; size: number }) => ReactNode } }>;
  emitter: { emit: (event: TabEvent) => unknown };
  navigateToTab: (routeKey: string) => void;
};

function PillTabBar({
  state,
  descriptors,
  emitter,
  navigateToTab,
  bottomPad,
  barHeight,
}: PillBarProps & { bottomPad: number; barHeight: number }) {
  return (
    <View style={[styles.dock, { height: barHeight, paddingBottom: bottomPad }]} pointerEvents="box-none">
      <View style={styles.pill}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
          const color = focused ? colors.blue : colors.charcoal;
          return (
            <PillTab
              key={route.key}
              label={label}
              focused={focused}
              icon={options.tabBarIcon?.({ focused, color, size: ICON_SIZE })}
              onPress={() => {
                const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
                if (!focused && !tabPressPrevented(event)) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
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
  onLongPress,
}: {
  label: string;
  focused: boolean;
  icon: ReactNode;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const [scale] = useState(() => new Animated.Value(focused ? 1.04 : 1));
  useEffect(() => {
    Animated.timing(scale, { toValue: focused ? 1.04 : 1, duration: 180, useNativeDriver: true }).start();
  }, [focused, scale]);
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: focused }}
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.item}
    >
      <Animated.View style={[styles.itemInner, { transform: [{ scale }] }]}>
        {icon}
      </Animated.View>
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
