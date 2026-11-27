export const ANDROID_MAPS_KEY_NAME = "EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY";
export const IOS_MAPS_KEY_NAME = "EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY";

type Env = Record<string, string | undefined>;

// Direct member access is required. Expo inlines these names and leaves process.env[name] empty in the app.
const androidMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY;
const iosMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY;

export function platformMapsKey(platform: string, env?: Env) {
  const android = env ? env[ANDROID_MAPS_KEY_NAME] : androidMapsKey;
  const ios = env ? env[IOS_MAPS_KEY_NAME] : iosMapsKey;
  const value = platform === "android" ? android : platform === "ios" ? ios : "";
  return value?.trim() ?? "";
}

export function usesGoogleMaps(platform: string, env?: Env) {
  return platformMapsKey(platform, env).length > 0;
}

export type MapProviderChoice = "google" | "apple" | "missing-key";

/**
 * Expo Go on iOS ships Apple Maps only. A development or release build uses Google Maps on both platforms.
 * Expo Go on Android already includes Google Maps and its own key.
 */
export function mapProviderChoice(platform: string, expoGo: boolean, env?: Env): MapProviderChoice {
  if (expoGo && platform === "ios") return "apple";
  if (expoGo && platform === "android") return "google";
  if (platform !== "android" && platform !== "ios") return "missing-key";
  return platformMapsKey(platform, env).length > 0 ? "google" : "missing-key";
}

export interface MapPoint {
  id: string;
  latitude: number;
  longitude: number;
}

/** Nudge markers that share a coordinate so each pin stays tappable. */
export function separateOverlappingMarkers<T extends MapPoint>(markers: T[]): T[] {
  const seen = new Map<string, number>();
  return markers.map((marker) => {
    const key = `${marker.latitude.toFixed(5)},${marker.longitude.toFixed(5)}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    if (count === 0) return marker;
    const angle = count * 0.9;
    const radius = 0.00018 * count;
    return {
      ...marker,
      latitude: marker.latitude + Math.sin(angle) * radius,
      longitude: marker.longitude + Math.cos(angle) * radius,
    };
  });
}
