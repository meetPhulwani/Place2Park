import { ApiRequestError } from "../api/client";

export type PushRegistrationReason = "denied" | "unavailable" | "unsupported" | "failed";

/** Android remote push was removed from Expo Go (SDK 53+). iOS Expo Go still attempts token fetch. */
export function pushRuntimeSupported(input: { platform: string; isExpoGo: boolean }) {
  if (input.isExpoGo && input.platform === "android") return false;
  return true;
}

export function isExpoPushToken(value: string) {
  return /^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/.test(value);
}

export function easProjectId(extra: { eas?: { projectId?: string } } | null | undefined, easConfigProjectId?: string) {
  const fromExtra = extra?.eas?.projectId?.trim() ?? "";
  if (fromExtra) return fromExtra;
  return easConfigProjectId?.trim() ?? "";
}

/** 404 means the API build does not expose push registration yet — treat as optional. */
export function pushRegistrationFailureReason(err: unknown): PushRegistrationReason {
  if (err instanceof ApiRequestError && err.status === 404) return "unsupported";
  if (err instanceof ApiRequestError && err.status === 401) return "failed";
  return "failed";
}
