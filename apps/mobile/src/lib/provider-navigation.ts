import type { Href } from "expo-router";

export type ProviderNavKey = "dashboard" | "spaces" | "bookings" | "earnings" | "profile" | "settings";

export type ProviderNavItem = {
  key: ProviderNavKey;
  /** Android drawer label */
  drawerLabel: string;
  /** iOS tab label */
  tabLabel: string;
  href: Href;
  match: (pathname: string) => boolean;
};

function pathMatches(pathname: string, candidates: string[]) {
  const normalized = pathname.replace(/\/+$/, "") || "/";
  return candidates.some((candidate) => {
    const target = candidate.replace(/\/+$/, "") || "/";
    return normalized === target || normalized.endsWith(target);
  });
}

/** Android drawer destinations (Settings is separate; Log out is not a nav item). */
export const PROVIDER_DRAWER_ITEMS: ProviderNavItem[] = [
  {
    key: "dashboard",
    drawerLabel: "Dashboard",
    tabLabel: "Dashboard",
    href: "/(app)/host" as Href,
    match: (pathname) =>
      pathMatches(pathname, ["/(app)/host", "/host"]) &&
      !pathname.includes("listings") &&
      !pathname.includes("bookings") &&
      !pathname.includes("earnings") &&
      !pathname.includes("calendar") &&
      !pathname.includes("listing-form"),
  },
  {
    key: "spaces",
    drawerLabel: "My Spaces",
    tabLabel: "My Spaces",
    href: "/(app)/host/listings" as Href,
    match: (pathname) => pathname.includes("listings") || pathname.includes("listing-form"),
  },
  {
    key: "bookings",
    drawerLabel: "Bookings",
    tabLabel: "Parkings",
    href: "/(app)/host/bookings" as Href,
    match: (pathname) => pathname.includes("host/booking") || pathname.includes("host/bookings"),
  },
  {
    key: "earnings",
    drawerLabel: "Earnings",
    tabLabel: "Earnings",
    href: "/(app)/host/earnings" as Href,
    match: (pathname) => pathname.includes("earnings"),
  },
  {
    key: "profile",
    drawerLabel: "Profile",
    tabLabel: "Profile",
    href: "/(app)/(tabs)/profile" as Href,
    match: (pathname) => pathMatches(pathname, ["/profile", "/(app)/(tabs)/profile"]),
  },
  {
    key: "settings",
    drawerLabel: "Settings",
    tabLabel: "Settings",
    href: "/(app)/settings" as Href,
    match: (pathname) => pathname.includes("settings"),
  },
];

/** iOS bottom tabs — Settings and Log out stay on Profile. */
export const PROVIDER_TAB_ITEMS = PROVIDER_DRAWER_ITEMS.filter((item) => item.key !== "settings");

export const PROVIDER_HOME_HREF = "/(app)/host" as Href;
