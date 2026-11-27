import { useCallback } from "react";
import { Platform, Pressable, StyleSheet, View } from "react-native";
import { router, type Href } from "expo-router";
import Menu from "lucide-react-native/icons/menu";
import { useQueryClient } from "@tanstack/react-query";
import { colors, layout } from "../constants/theme";
import {
  EXPLORE_HOME_HREF,
  notifyExploreHomeRefresh,
  refreshExploreQueries,
  shouldTriggerExploreHome,
} from "../lib/home-navigation";
import { Logo } from "./logo";
import { useAndroidDrawer } from "./navigation/android-drawer-context";

/** Shared text-only Place2Park wordmark. Tapping returns to Explore and refreshes search. */
export function BrandHeader() {
  const queryClient = useQueryClient();
  const drawer = useAndroidDrawer();

  const goHome = useCallback(() => {
    if (!shouldTriggerExploreHome()) return;
    // navigate reuses the existing tabs screen instead of stacking a duplicate Explore.
    router.navigate(EXPLORE_HOME_HREF as Href);
    // Prefer Explore's mounted refresh (location + queries). Fall back if the tab is not mounted.
    if (!notifyExploreHomeRefresh()) {
      void refreshExploreQueries(queryClient);
    }
  }, [queryClient]);

  const wordmark = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Place2Park home"
      accessibilityHint="Goes to Explore and refreshes parking results"
      hitSlop={8}
      onPress={goHome}
      style={({ pressed }) => [styles.wordmarkTap, pressed ? styles.pressed : null]}
    >
      <Logo variant="word" decorative />
    </Pressable>
  );

  if (Platform.OS === "android" && drawer) {
    return (
      <View style={styles.androidRow}>
        <View style={styles.androidWordmark}>{wordmark}</View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open menu"
          hitSlop={8}
          onPress={drawer.openDrawer}
          style={({ pressed }) => [styles.menuButton, pressed ? styles.pressed : null]}
        >
          <Menu color={colors.charcoal} size={24} strokeWidth={2} />
        </Pressable>
      </View>
    );
  }

  return <View style={styles.iosWrap}>{wordmark}</View>;
}

const styles = StyleSheet.create({
  iosWrap: {
    minHeight: layout.hit,
    justifyContent: "center",
    alignSelf: "flex-start",
    marginBottom: layout.tight,
  },
  wordmarkTap: {
    minHeight: layout.hit,
    justifyContent: "center",
  },
  androidRow: {
    minHeight: layout.hit,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "stretch",
    marginBottom: layout.tight,
  },
  androidWordmark: {
    flex: 1,
    minHeight: layout.hit,
    justifyContent: "center",
  },
  menuButton: {
    width: layout.hit,
    height: layout.hit,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.72,
  },
});
