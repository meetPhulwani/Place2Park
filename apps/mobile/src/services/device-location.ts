import * as Location from "expo-location";
import { locationAccess, locationFailureMessage, settingsHint, type LocationAccess } from "../lib/location-access";

export type CurrentLocation =
  | { ok: true; lat: number; lng: number; accuracyMeters?: number }
  | { ok: false; access: LocationAccess; message: string };

const LOCATION_TIMEOUT_MS = 12_000;
let inFlight: Promise<CurrentLocation> | null = null;

export function readCurrentLocation(): Promise<CurrentLocation> {
  if (inFlight) return inFlight;
  inFlight = locate().finally(() => {
    inFlight = null;
  });
  return inFlight;
}

async function locate(): Promise<CurrentLocation> {
  const servicesOn = await Location.hasServicesEnabledAsync().catch(() => false);
  if (!servicesOn) {
    return { ok: false, access: "unavailable", message: settingsHint("unavailable") ?? "Location is turned off on this device." };
  }
  const existing = await Location.getForegroundPermissionsAsync();
  if (existing.status !== "granted" && existing.canAskAgain === false) {
    return { ok: false, access: "blocked", message: settingsHint("blocked") ?? "Location is off for Place2Park." };
  }
  const permission = existing.status === "granted" ? existing : await Location.requestForegroundPermissionsAsync();
  const access = locationAccess(permission.status, permission.canAskAgain);
  if (access !== "granted") {
    return { ok: false, access, message: settingsHint(access) ?? "Location was not allowed." };
  }
  try {
    const position = await withTimeout(
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      LOCATION_TIMEOUT_MS
    );
    const lat = position.coords.latitude;
    const lng = position.coords.longitude;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) {
      return { ok: false, access: "granted", message: "Couldn't read your location. Try again." };
    }
    const accuracy = position.coords.accuracy;
    return {
      ok: true,
      lat,
      lng,
      accuracyMeters: typeof accuracy === "number" && Number.isFinite(accuracy) && accuracy > 0 ? accuracy : undefined,
    };
  } catch (error) {
    return { ok: false, access: "granted", message: locationFailureMessage(error) };
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("location timeout")), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}
