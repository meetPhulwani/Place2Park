export type LocationAccess = "granted" | "denied" | "blocked" | "unavailable" | "unknown";

export function locationAccess(status: string, canAskAgain: boolean | undefined): LocationAccess {
  if (status === "granted") return "granted";
  if (status === "denied" && canAskAgain === false) return "blocked";
  if (status === "denied") return "denied";
  return "unknown";
}

export function locationFailureMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : "";
  if (message.includes("timeout")) return "Location timed out. Try again.";
  if (message.includes("disabled") || message.includes("unavailable") || message.includes("location services")) {
    return "Location is turned off on this device.";
  }
  return "Couldn't read your location. Try again.";
}

export function settingsHint(access: LocationAccess): string | null {
  if (access === "blocked") return "Location is off for Place2Park. Turn it on in device settings, then try again.";
  if (access === "denied") return "Location was not allowed. Try again to show parking near you.";
  if (access === "unavailable") return "Location is turned off on this device.";
  return null;
}
