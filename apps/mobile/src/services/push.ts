import { Platform } from "react-native";
import Constants from "expo-constants";
import { isRunningInExpoGo } from "expo";
import * as Notifications from "expo-notifications";
import type { ApiClient } from "../api/client";
import { registerPushToken } from "../api/engagement";
import {
  easProjectId,
  isExpoPushToken,
  pushRegistrationFailureReason,
  pushRuntimeSupported,
  type PushRegistrationReason,
} from "../lib/push-registration";

export type PushRegistrationResult =
  | { registered: true }
  | { registered: false; reason: PushRegistrationReason };

let skipWhileUnsupported = false;

/** Test helper: clear the session memo that stops repeat 404 calls. */
export function resetPushRegistrationMemo() {
  skipWhileUnsupported = false;
}

/**
 * Registers this device's Expo push token for the signed-in account.
 * Optional for beta: missing API route, denied permission, or unsupported runtime
 * returns without throwing so the app does not spam 404s.
 */
export async function registerForPush(client: ApiClient): Promise<PushRegistrationResult> {
  if (skipWhileUnsupported) return { registered: false, reason: "unsupported" };
  if (!pushRuntimeSupported({ platform: Platform.OS, isExpoGo: isRunningInExpoGo() })) {
    return { registered: false, reason: "unsupported" };
  }

  const current = await Notifications.getPermissionsAsync();
  const permission = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!permission.granted) return { registered: false, reason: "denied" };

  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("default", {
      name: "default",
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const projectId = easProjectId(
    Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined,
    Constants.easConfig?.projectId
  );
  if (!projectId) return { registered: false, reason: "unavailable" };

  let value = "";
  try {
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    value = token.data;
  } catch {
    return { registered: false, reason: "unavailable" };
  }
  if (!isExpoPushToken(value)) return { registered: false, reason: "unavailable" };

  try {
    await registerPushToken(client, value, Platform.OS === "ios" ? "ios" : "android");
    return { registered: true };
  } catch (err) {
    const reason = pushRegistrationFailureReason(err);
    if (reason === "unsupported") skipWhileUnsupported = true;
    return { registered: false, reason };
  }
}
