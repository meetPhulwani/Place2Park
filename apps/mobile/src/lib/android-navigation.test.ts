import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("platform navigation split", () => {
  it("hides the bottom tab bar on Android and keeps the iOS pill bar", () => {
    const tabs = readFileSync(new URL("../../app/(app)/(tabs)/_layout.tsx", import.meta.url), "utf8");
    assert.match(tabs, /Platform\.OS === "android"/);
    assert.match(tabs, /tabBar=\{isAndroid \? \(\) => null/);
    assert.match(tabs, /PillTabBar/);
  });

  it("wires an Android-only right drawer into the signed-in stack", () => {
    const appLayout = readFileSync(new URL("../../app/(app)/_layout.tsx", import.meta.url), "utf8");
    assert.match(appLayout, /AndroidDrawerProvider/);
    const drawer = readFileSync(new URL("../components/navigation/android-drawer.tsx", import.meta.url), "utf8");
    assert.match(drawer, /Platform\.OS !== "android"/);
    assert.match(drawer, /hardwareBackPress/);
    assert.match(drawer, /Log out/);
    assert.match(drawer, /Settings/);
  });

  it("shows the Android hamburger only when the drawer context exists", () => {
    const header = readFileSync(new URL("../components/brand-header.tsx", import.meta.url), "utf8");
    assert.match(header, /Platform\.OS === "android"/);
    assert.match(header, /Open menu/);
    assert.match(header, /useAndroidDrawer/);
  });
});
