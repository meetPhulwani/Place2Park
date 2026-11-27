import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Animated,
  BackHandler,
  Dimensions,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router, usePathname, type Href } from "expo-router";
import Building2 from "lucide-react-native/icons/building-2";
import CalendarCheck from "lucide-react-native/icons/calendar-check";
import Compass from "lucide-react-native/icons/compass";
import Heart from "lucide-react-native/icons/heart";
import LayoutDashboard from "lucide-react-native/icons/layout-dashboard";
import LogOut from "lucide-react-native/icons/log-out";
import Settings from "lucide-react-native/icons/settings";
import UserRound from "lucide-react-native/icons/user-round";
import Wallet from "lucide-react-native/icons/wallet";
import X from "lucide-react-native/icons/x";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, fonts, layout, type } from "../../constants/theme";
import { EXPLORE_HOME_HREF } from "../../lib/home-navigation";
import { PROVIDER_DRAWER_ITEMS } from "../../lib/provider-navigation";
import { isProviderRole } from "../../lib/settings";
import { useAuth } from "../../services/auth-context";
import { Logo } from "../logo";
import { AndroidDrawerContext } from "./android-drawer-context";

const DRAWER_WIDTH = Math.min(320, Dimensions.get("window").width * 0.86);
const ANIM_MS = 220;

type NavItem = {
  key: string;
  label: string;
  href: Href;
  match: (pathname: string) => boolean;
  Icon: typeof Compass;
};

function pathMatches(pathname: string, candidates: string[]) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return candidates.some((candidate) => {
    const target = candidate.replace(/\/+$/, "") || "/";
    return normalized === target || normalized.endsWith(target);
  });
}

const SEEKER_NAV: NavItem[] = [
  {
    key: "explore",
    label: "Explore",
    href: EXPLORE_HOME_HREF as Href,
    match: (pathname) =>
      pathMatches(pathname, ["/", "/(app)/(tabs)", "/(app)/(tabs)/index", "/index"]) &&
      !pathname.includes("saved") &&
      !pathname.includes("bookings") &&
      !pathname.includes("profile") &&
      !pathname.includes("settings") &&
      !pathname.includes("host"),
    Icon: Compass,
  },
  {
    key: "saved",
    label: "Saved",
    href: "/(app)/(tabs)/saved" as Href,
    match: (pathname) => pathMatches(pathname, ["/saved", "/(app)/(tabs)/saved"]),
    Icon: Heart,
  },
  {
    key: "bookings",
    label: "Bookings",
    href: "/(app)/(tabs)/bookings" as Href,
    match: (pathname) => pathMatches(pathname, ["/bookings", "/(app)/(tabs)/bookings"]) && !pathname.includes("host"),
    Icon: CalendarCheck,
  },
  {
    key: "profile",
    label: "Profile",
    href: "/(app)/(tabs)/profile" as Href,
    match: (pathname) => pathMatches(pathname, ["/profile", "/(app)/(tabs)/profile"]),
    Icon: UserRound,
  },
  {
    key: "settings",
    label: "Settings",
    href: "/(app)/settings" as Href,
    match: (pathname) => pathname.includes("settings"),
    Icon: Settings,
  },
];

const PROVIDER_ICONS: Record<string, typeof Compass> = {
  dashboard: LayoutDashboard,
  spaces: Building2,
  bookings: CalendarCheck,
  earnings: Wallet,
  profile: UserRound,
  settings: Settings,
};

function providerNavItems(): NavItem[] {
  return PROVIDER_DRAWER_ITEMS.map((item) => ({
    key: item.key,
    label: item.drawerLabel,
    href: item.href,
    match: item.match,
    Icon: PROVIDER_ICONS[item.key] ?? Compass,
  }));
}

export function AndroidDrawerProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openDrawer = useCallback(() => setOpen(true), []);
  const closeDrawer = useCallback(() => setOpen(false), []);
  const value = useMemo(() => ({ open, openDrawer, closeDrawer }), [open, openDrawer, closeDrawer]);

  if (Platform.OS !== "android") {
    return <>{children}</>;
  }

  return (
    <AndroidDrawerContext.Provider value={value}>
      {children}
      <AndroidSideDrawer visible={open} onClose={closeDrawer} />
    </AndroidDrawerContext.Provider>
  );
}

function AndroidSideDrawer({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { state, logout } = useAuth();
  const user = state.status === "signed-in" ? state.user : null;
  const provider = isProviderRole(user?.role);
  const navItems = provider ? providerNavItems() : SEEKER_NAV;
  const progress = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);

  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: ANIM_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setMounted(false);
    });
  }, [progress, visible]);

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose, visible]);

  if (!mounted) return null;

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [DRAWER_WIDTH, 0],
  });
  const overlayOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.4],
  });

  return (
    <Modal transparent visible={mounted} animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.root} pointerEvents="box-none">
        <Animated.View style={[styles.overlay, { opacity: overlayOpacity }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close menu" style={StyleSheet.absoluteFill} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={[
            styles.drawer,
            {
              width: DRAWER_WIDTH,
              paddingTop: insets.top + layout.gap,
              paddingBottom: Math.max(insets.bottom, layout.gap),
              transform: [{ translateX }],
            },
          ]}
        >
          <View style={styles.drawerHeader}>
            <Logo variant="word" decorative />
            <Pressable accessibilityRole="button" accessibilityLabel="Close menu" hitSlop={8} onPress={onClose} style={styles.close}>
              <X color={colors.charcoal} size={22} strokeWidth={2} />
            </Pressable>
          </View>
          {user ? (
            <View style={styles.userBlock}>
              <Text style={styles.userName} numberOfLines={1}>
                {user.name}
              </Text>
              <Text style={styles.userEmail} numberOfLines={1}>
                {user.email}
              </Text>
            </View>
          ) : null}
          <View style={styles.navList}>
            {navItems.map((item) => {
              const active = item.match(pathname);
              const color = active ? colors.blue : colors.charcoal;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => {
                    onClose();
                    router.navigate(item.href);
                  }}
                  style={[styles.navItem, active ? styles.navItemActive : null]}
                >
                  <item.Icon color={color} size={22} strokeWidth={active ? 2.25 : 1.75} />
                  <Text style={[styles.navLabel, active ? styles.navLabelActive : null]}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.footer}>
            <View style={styles.divider} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Log out"
              onPress={() => {
                onClose();
                void logout();
              }}
              style={styles.navItem}
            >
              <LogOut color={colors.danger} size={22} strokeWidth={1.75} />
              <Text style={[styles.navLabel, styles.logoutLabel]}>Log out</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: "row", justifyContent: "flex-end" },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.charcoal },
  drawer: {
    height: "100%",
    backgroundColor: colors.white,
    borderTopLeftRadius: layout.radius,
    borderBottomLeftRadius: layout.radius,
    paddingHorizontal: layout.gap,
    shadowColor: colors.charcoal,
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 16,
  },
  drawerHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: layout.hit,
    marginBottom: layout.gap,
  },
  close: {
    width: layout.hit,
    height: layout.hit,
    alignItems: "center",
    justifyContent: "center",
  },
  userBlock: { gap: layout.micro, marginBottom: layout.gap },
  userName: { ...type.card },
  userEmail: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 18 },
  navList: { flex: 1, gap: layout.micro },
  navItem: {
    minHeight: layout.row,
    flexDirection: "row",
    alignItems: "center",
    gap: layout.gap,
    paddingHorizontal: layout.tight,
    borderRadius: layout.controlRadius,
  },
  navItemActive: { backgroundColor: colors.soft },
  navLabel: { color: colors.charcoal, fontFamily: fonts.medium, fontSize: 16, lineHeight: 22 },
  navLabelActive: { color: colors.blue, fontFamily: fonts.semibold },
  footer: { marginTop: "auto" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: layout.tight },
  logoutLabel: { color: colors.danger },
});
