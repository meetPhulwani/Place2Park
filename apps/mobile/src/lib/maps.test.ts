import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { mapProviderChoice, platformMapsKey, separateOverlappingMarkers, usesGoogleMaps } from "./maps";

describe("Google Maps keys", () => {
  it("uses the platform key and ignores a missing or shared key", () => {
    const empty = { EXPO_PUBLIC_GOOGLE_MAPS_API_KEY: "shared-key" };
    assert.equal(usesGoogleMaps("android", empty), false);
    assert.equal(usesGoogleMaps("ios", empty), false);
    assert.equal(platformMapsKey("web", { EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY: "android-key" }), "");
    assert.equal(platformMapsKey("android", { EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY: " android-key " }), "android-key");
    assert.equal(usesGoogleMaps("ios", { EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY: "ios-key" }), true);
    assert.equal(usesGoogleMaps("android", { EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY: "ios-key" }), false);
  });

  it("uses Apple Maps only inside Expo Go on iOS", () => {
    const keyed = {
      EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY: "android-key",
      EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY: "ios-key",
    };
    assert.equal(mapProviderChoice("ios", true, keyed), "apple");
    assert.equal(mapProviderChoice("android", true, {}), "google");
    assert.equal(mapProviderChoice("ios", false, keyed), "google");
    assert.equal(mapProviderChoice("android", false, keyed), "google");
    assert.equal(mapProviderChoice("ios", false, {}), "missing-key");
    assert.equal(mapProviderChoice("android", false, {}), "missing-key");
  });

  it("keeps the platform keys as direct Expo env reads", () => {
    const source = readFileSync(new URL("./maps.ts", import.meta.url), "utf8");
    assert.match(source, /process\.env\.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY/);
    assert.match(source, /process\.env\.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY/);
  });

  it("separates markers that share a coordinate", () => {
    const [first, second] = separateOverlappingMarkers([
      { id: "a", latitude: 19.06, longitude: 72.83 },
      { id: "b", latitude: 19.06, longitude: 72.83 },
    ]);
    assert.equal(first?.latitude, 19.06);
    assert.notEqual(second?.latitude, 19.06);
    assert.notEqual(second?.longitude, 72.83);
  });
});
