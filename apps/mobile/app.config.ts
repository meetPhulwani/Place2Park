import type { ConfigContext, ExpoConfig } from "expo/config";

const profile = process.env.EAS_BUILD_PROFILE;
const releaseBuild = profile === "preview" || profile === "production";
const androidMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_ANDROID_API_KEY?.trim() ?? "";
const iosMapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_IOS_API_KEY?.trim() ?? "";
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? "";

/**
 * R8 keep rules for AndroidX WorkManager + Room (pulled in by react-native-maps).
 * Keep this string in sync with src/lib/android-workmanager-r8.ts.
 */
const ANDROID_WORKMANAGER_R8_KEEP_RULES = [
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class * extends androidx.work.InputMerger { <init>(); }",
].join("\n");

if (releaseBuild) {
  const normalized = apiUrl.replace(/\/+$/, "");
  if (!/^https:\/\/.+/i.test(normalized)) {
    throw new Error(
      "Release builds require EXPO_PUBLIC_API_URL=https://.../api (EAS secret or build env). Never ship a beta APK without a production API origin."
    );
  }
  if (!normalized.toLowerCase().endsWith("/api")) {
    throw new Error("EXPO_PUBLIC_API_URL must include the /api path prefix for release builds.");
  }
  const googleWeb = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() ?? "";
  const googleAndroid = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID?.trim() ?? "";
  if (!googleWeb || !googleAndroid) {
    console.warn(
      "[place2park] Release build is missing Google OAuth client IDs. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID and EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID as EAS secrets so Google sign-in works in the APK."
    );
  }
}

/**
 * Merge the static app.json (`config`) with build-time overrides.
 * Cleartext HTTP is allowed only for local/dev clients via expo-build-properties —
 * `android.usesCleartextTraffic` is not a valid app.json schema field.
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const android = { ...(config.android ?? {}) } as NonNullable<ExpoConfig["android"]> & {
    usesCleartextTraffic?: boolean;
  };
  delete android.usesCleartextTraffic;

  const plugins = [...(config.plugins ?? [])] as ExpoConfig["plugins"];

  return {
    ...config,
    name: config.name ?? "Place2Park",
    slug: config.slug ?? "place2park",
    android,
    ios: {
      ...config.ios,
      infoPlist: {
        ...(config.ios?.infoPlist ?? {}),
        NSLocationWhenInUseUsageDescription: "Place2Park uses your location to show parking near you.",
        NSPhotoLibraryUsageDescription: "Place2Park needs photo access to update your profile picture.",
        LSApplicationQueriesSchemes: ["tez", "gpay", "phonepe", "paytmmp", "paytm", "bhim", "upi"],
      },
    },
    plugins: [
      ...(plugins ?? []),
      [
        "expo-build-properties",
        {
          android: {
            usesCleartextTraffic: !releaseBuild,
            // Expo SDK 58 / RN 0.88: edge-to-edge is mandatory on Android 16+ and
            // `android.edgeToEdgeEnabled` was removed. Do not reintroduce that flag.
            // System bar overlap is handled in JS via SafeAreaProvider + insets.
            // react-native-maps pulls WorkManager 2.9.1 / Room 2.5.0. SDK 58 R8 full mode
            // strips their reflective no-arg constructors and crashes at WorkManagerInitializer.
            extraProguardRules: ANDROID_WORKMANAGER_R8_KEEP_RULES,
          },
        },
      ],
      [
        "react-native-maps",
        {
          androidGoogleMapsApiKey: androidMapsKey,
          iosGoogleMapsApiKey: iosMapsKey,
        },
      ],
    ],
    extra: {
      ...config.extra,
      eas: {
        ...(typeof config.extra?.eas === "object" && config.extra.eas ? config.extra.eas : {}),
        projectId: "ba75cc98-8251-44e2-9e63-ff5bd7ac4836",
      },
      privacyPolicyUrl: "https://www.place2park.me/privacy-policy",
      termsUrl: "https://www.place2park.me/terms-and-conditions",
    },
  } satisfies ExpoConfig;
};
