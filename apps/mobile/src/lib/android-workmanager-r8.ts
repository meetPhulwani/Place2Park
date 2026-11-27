/**
 * R8 keep rules for AndroidX WorkManager + Room used by react-native-maps.
 *
 * Expo SDK 58 enables minify in release builds. WorkManager 2.9.1 creates
 * `WorkDatabase_Impl` and `InputMerger` subclasses by reflection. Room 2.5.0 /
 * work-runtime 2.9.1 consumer rules keep the classes but not `<init>()`, so R8
 * full mode removes the constructors and cold start dies in
 * `androidx.startup.InitializationProvider` with:
 * `Failed to create an instance of class androidx.work.impl.WorkDatabase.canonicalName`.
 *
 * @see https://github.com/expo/expo/issues/51337
 * @see https://github.com/react-native-maps/react-native-maps/issues/6038
 */
export const ANDROID_WORKMANAGER_R8_KEEP_RULES = [
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class * extends androidx.work.InputMerger { <init>(); }",
].join("\n");
