import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("platform navigation split", () => {
  it("hides the bottom tab bar on Android and keeps the iOS pill bar for seekers", () => {
    const tabs = readFileSync(new URL("../../app/(app)/(tabs)/_layout.tsx", import.meta.url), "utf8");
    assert.match(tabs, /Platform\.OS === "android"/);
    assert.match(tabs, /isAndroid \|\| provider/);
    assert.match(tabs, /PillTabBar/);
    assert.match(tabs, /tabBar=\{isAndroid \|\| provider \? \(\) => null/);
  });

  it("wires an Android-only right drawer into the signed-in stack", () => {
    const appLayout = readFileSync(new URL("../../app/(app)/_layout.tsx", import.meta.url), "utf8");
    assert.match(appLayout, /AndroidDrawerProvider/);
    assert.match(appLayout, /ProviderPillBar/);
    const drawer = readFileSync(new URL("../components/navigation/android-drawer.tsx", import.meta.url), "utf8");
    assert.match(drawer, /Platform\.OS !== "android"/);
    assert.match(drawer, /hardwareBackPress/);
    assert.match(drawer, /isProviderRole/);
    assert.match(drawer, /PROVIDER_DRAWER_ITEMS/);
    assert.match(drawer, /SEEKER_NAV/);
    assert.match(drawer, /label: "Explore"/);
    assert.match(drawer, /label: "Saved"/);
    assert.match(drawer, /label: "Bookings"/);
    assert.match(drawer, /label: "Profile"/);
    assert.match(drawer, /label: "Settings"/);
    assert.match(drawer, /Log out/);

    const nav = readFileSync(new URL("./provider-navigation.ts", import.meta.url), "utf8");
    assert.match(nav, /drawerLabel: "Dashboard"/);
    assert.match(nav, /drawerLabel: "My Spaces"/);
    assert.match(nav, /drawerLabel: "Bookings"/);
    assert.match(nav, /drawerLabel: "Earnings"/);
    assert.match(nav, /drawerLabel: "Profile"/);
    assert.match(nav, /drawerLabel: "Settings"/);
    assert.match(nav, /\/\(app\)\/host"/);
    assert.match(nav, /host\/listings/);
    assert.match(nav, /host\/bookings/);
    assert.match(nav, /host\/earnings/);
    const dashboardAt = nav.indexOf('drawerLabel: "Dashboard"');
    const spacesAt = nav.indexOf('drawerLabel: "My Spaces"');
    const bookingsAt = nav.indexOf('drawerLabel: "Bookings"');
    const earningsAt = nav.indexOf('drawerLabel: "Earnings"');
    const profileAt = nav.indexOf('drawerLabel: "Profile"');
    const settingsAt = nav.indexOf('drawerLabel: "Settings"');
    assert.ok(
      dashboardAt >= 0 &&
        dashboardAt < spacesAt &&
        spacesAt < bookingsAt &&
        bookingsAt < earningsAt &&
        earningsAt < profileAt &&
        profileAt < settingsAt
    );
  });

  it("shows the Android hamburger only when the drawer context exists", () => {
    const header = readFileSync(new URL("../components/brand-header.tsx", import.meta.url), "utf8");
    assert.match(header, /Platform\.OS === "android"/);
    assert.match(header, /Open menu/);
    assert.match(header, /useAndroidDrawer/);
    assert.match(header, /drawer\.openDrawer/);
    assert.match(header, /Host: menu top-right/);
    assert.match(header, /Seeker: menu top-left/);
    assert.match(header, /if \(provider\)/);
    assert.match(header, /styles\.seekerRow/);
  });

  it("wraps the root layout in SafeAreaProvider for Android system bars", () => {
    const root = readFileSync(new URL("../../app/_layout.tsx", import.meta.url), "utf8");
    assert.match(root, /SafeAreaProvider/);
    assert.match(root, /react-native-safe-area-context/);
    assert.match(root, /StatusBar style="dark"/);
    assert.doesNotMatch(root, /edgeToEdgeEnabled/);
  });

  it("keeps BrandHeader on Host stack screens and omits the Tools dashboard section", () => {
    for (const relative of [
      "index.tsx",
      "listings.tsx",
      "bookings.tsx",
      "earnings.tsx",
      "calendar.tsx",
      "listing-form.tsx",
      "booking/[id].tsx",
    ]) {
      const source = readFileSync(new URL(`../../app/(app)/host/${relative}`, import.meta.url), "utf8");
      assert.match(source, /BrandHeader/);
    }
    const dashboard = readFileSync(new URL("../../app/(app)/host/index.tsx", import.meta.url), "utf8");
    assert.doesNotMatch(dashboard, /Tools/);
    assert.doesNotMatch(dashboard, /Calendar/);
    assert.doesNotMatch(dashboard, /listing-form/);
  });

  it("submits completed host listings with Verify and Publish instead of draft-by-default", () => {
    const form = readFileSync(new URL("../../app/(app)/host/listing-form.tsx", import.meta.url), "utf8");
    assert.match(form, /Verify and Publish/);
    assert.match(form, /Save as draft/);
    assert.match(form, /Pending Verification/);
    assert.match(form, /submit\(true\)/);
    assert.match(form, /submit\(false\)/);
    assert.match(form, /publish,/);
    assert.doesNotMatch(form, /Save listing/);
    assert.doesNotMatch(form, /Save the Parking/);
    assert.doesNotMatch(form, /setPublish/);
  });

  it("maps iOS provider tabs to existing host routes without a Reviews tab", () => {
    const nav = readFileSync(new URL("./provider-navigation.ts", import.meta.url), "utf8");
    assert.match(nav, /PROVIDER_TAB_ITEMS/);
    assert.match(nav, /tabLabel: "Parkings"/);
    assert.match(nav, /host\/bookings/);
    assert.match(nav, /filter\(\(item\) => item\.key !== "settings"\)/);
    assert.doesNotMatch(nav, /Reviews/);
    const pill = readFileSync(new URL("../components/navigation/provider-pill-bar.tsx", import.meta.url), "utf8");
    assert.match(pill, /Platform\.OS !== "ios"/);
    assert.match(pill, /PROVIDER_TAB_ITEMS/);
  });
});
