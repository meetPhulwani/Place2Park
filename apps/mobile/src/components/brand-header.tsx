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
import { PROVIDER_HOME_HREF } from "../lib/provider-navigation";
import { isProviderRole } from "../lib/settings";
import { useAuth } from "../services/auth-context";
import { Logo } from "./logo";
import { useAndroidDrawer } from "./navigation/android-drawer-context";

/** Shared text-only Place2Park wordmark. Android also shows the Host/Seeker drawer menu. */
export function BrandHeader() {
  const queryClient = useQueryClient();
  const drawer = useAndroidDrawer();
  const { state } = useAuth();
  const provider = state.status === "signed-in" && isProviderRole(state.user.role);

  const goHome = useCallback(() => {
    if (provider) {
      router.navigate(PROVIDER_HOME_HREF);
      return;
    }
    if (!shouldTriggerExploreHome()) return;
    router.navigate(EXPLORE_HOME_HREF as Href);
    if (!notifyExploreHomeRefresh()) {
      void refreshExploreQueries(queryClient);
    }
  }, [provider, queryClient]);

  const wordmark = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Place2Park home"
      accessibilityHint={provider ? "Goes to the provider dashboard" : "Goes to Explore and refreshes parking results"}
      hitSlop={8}
      onPress={goHome}
      style={({ pressed }) => [styles.wordmarkTap, pressed ? styles.pressed : null]}
    >
      <Logo variant="word" decorative />
    </Pressable>
  );

  if (Platform.OS === "android" && drawer) {
    const menu = (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Open menu"
        hitSlop={8}
        onPress={drawer.openDrawer}
        style={({ pressed }) => [styles.menuButton, pressed ? styles.pressed : null]}
      >
        <Menu color={colors.charcoal} size={24} strokeWidth={2} />
      </Pressable>
    );
    // Host: menu top-right. Seeker: menu top-left (unchanged seeker layout).
    if (provider) {
      return (
        <View style={styles.androidRow}>
          <View style={styles.androidWordmark}>{wordmark}</View>
          {menu}
        </View>
      );
    }
    return (
      <View style={[styles.androidRow, styles.seekerRow]}>
        {menu}
        <View style={styles.androidWordmark}>{wordmark}</View>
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
  seekerRow: {
    justifyContent: "flex-start",
    gap: layout.tight,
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
