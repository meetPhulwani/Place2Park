import { NEARBY_RADIUS_KM, validCoordinate } from "./listings";
import type { SearchDraft } from "../types/listing";

export type ExplorePlace = {
  lat: number;
  lng: number;
  label: string;
  secondary?: string;
  placeId?: string;
  formattedAddress?: string;
  category?: string;
};

export type DeviceLocationPoint = {
  lat: number;
  lng: number;
  accuracyMeters?: number;
};

export type ExploreFilters = {
  vehicleType?: "CAR" | "BIKE";
  covered: boolean;
  ev: boolean;
  minRating?: number;
  /** Search radius in km. Defaults to the nearby limit. */
  maxDistanceKm: number;
};

export const WITHIN_5_KM = 5;

export function isUsableCoordinate(lat: number, lng: number): boolean {
  return validCoordinate(lat, lng);
}

export function hasExploreDestination(destination: ExplorePlace | null): destination is ExplorePlace {
  return destination != null && isUsableCoordinate(destination.lat, destination.lng);
}

/** Destination search centre. Device GPS is never substituted as a destination. */
export function destinationSearchCenter(destination: ExplorePlace | null) {
  if (!hasExploreDestination(destination)) return null;
  return { lat: destination.lat, lng: destination.lng, label: destination.label };
}

/** Nearby GPS centre. Kept separate from destination search. */
export function nearbyGpsCenter(device: DeviceLocationPoint | null) {
  if (!device || !isUsableCoordinate(device.lat, device.lng)) return null;
  return { lat: device.lat, lng: device.lng, label: "Current location" };
}

/** Combined centre helper for older call sites. Prefer destinationSearchCenter / nearbyGpsCenter. */
export function exploreSearchCenter(destination: ExplorePlace | null, device: DeviceLocationPoint | null) {
  const destinationCenter = destinationSearchCenter(destination);
  if (destinationCenter) return { ...destinationCenter, source: "destination" as const };
  const deviceCenter = nearbyGpsCenter(device);
  if (deviceCenter) return { ...deviceCenter, source: "device" as const };
  return null;
}

/** List shows cards. Map shows only the map card after a destination is chosen. */
export function exploreContentMode(hasDestination: boolean, mode: "list" | "map"): "nearby" | "destination-list" | "destination-map" {
  if (!hasDestination) return "nearby";
  return mode === "map" ? "destination-map" : "destination-list";
}

export function defaultExploreFilters(): ExploreFilters {
  return { covered: false, ev: false, maxDistanceKm: NEARBY_RADIUS_KM };
}

export function toggleVehicleFilter(current: ExploreFilters["vehicleType"], next: "CAR" | "BIKE"): ExploreFilters["vehicleType"] {
  return current === next ? undefined : next;
}

export function toggleBooleanFilter(current: boolean): boolean {
  return !current;
}

export function toggleMinRating(current: number | undefined, next: number): number | undefined {
  return current === next ? undefined : next;
}

export function toggleDistanceKm(current: number, narrowed: number, full = NEARBY_RADIUS_KM): number {
  return current === narrowed ? full : narrowed;
}

export function exploreSearchDraft(
  center: { lat: number; lng: number } | null,
  filters: ExploreFilters,
  schedule?: { start: string; durationMins: number } | null
): SearchDraft | null {
  if (!center || !isUsableCoordinate(center.lat, center.lng)) return null;
  return {
    lat: center.lat,
    lng: center.lng,
    sort: "closest",
    maxDistanceKm: filters.maxDistanceKm > 0 && filters.maxDistanceKm <= NEARBY_RADIUS_KM ? filters.maxDistanceKm : NEARBY_RADIUS_KM,
    covered: filters.covered || undefined,
    ev: filters.ev || undefined,
    vehicleType: filters.vehicleType,
    minRating: filters.minRating,
    start: schedule?.start,
    durationMins: schedule?.durationMins,
  };
}

export function mapFitPoints(destination: ExplorePlace | null, device: DeviceLocationPoint | null) {
  const points: { latitude: number; longitude: number }[] = [];
  if (destination && isUsableCoordinate(destination.lat, destination.lng)) {
    points.push({ latitude: destination.lat, longitude: destination.lng });
  }
  if (device && isUsableCoordinate(device.lat, device.lng)) {
    points.push({ latitude: device.lat, longitude: device.lng });
  }
  return points;
}

export function createRecentPlaces(limit = 8) {
  const items: ExplorePlace[] = [];

  function keyOf(place: ExplorePlace) {
    if (place.placeId?.trim()) return `id:${place.placeId.trim()}`;
    return `${place.label.trim().toLowerCase()}|${place.lat.toFixed(5)}|${place.lng.toFixed(5)}`;
  }

  return {
    add(place: ExplorePlace) {
      if (!isUsableCoordinate(place.lat, place.lng)) return;
      const label = place.label.trim();
      if (label.length < 2) return;
      const next: ExplorePlace = {
        lat: place.lat,
        lng: place.lng,
        label,
        secondary: place.secondary?.trim() || undefined,
        placeId: place.placeId?.trim() || undefined,
        formattedAddress: place.formattedAddress?.trim() || undefined,
        category: place.category?.trim() || undefined,
      };
      const without = items.filter((item) => keyOf(item) !== keyOf(next));
      items.splice(0, items.length, next, ...without.slice(0, limit - 1));
    },
    list() {
      return items.map((item) => ({ ...item }));
    },
    clear() {
      items.splice(0, items.length);
    },
    replace(next: ExplorePlace[]) {
      const cleaned = next
        .filter((place) => isUsableCoordinate(place.lat, place.lng) && place.label.trim().length >= 2)
        .slice(0, limit)
        .map((place) => ({
          lat: place.lat,
          lng: place.lng,
          label: place.label.trim(),
          secondary: place.secondary?.trim() || undefined,
          placeId: place.placeId?.trim() || undefined,
          formattedAddress: place.formattedAddress?.trim() || undefined,
          category: place.category?.trim() || undefined,
        }));
      items.splice(0, items.length, ...cleaned);
    },
  };
}

export function serializeRecentPlaces(places: ExplorePlace[]): string {
  return JSON.stringify(
    places.map((place) => ({
      lat: place.lat,
      lng: place.lng,
      label: place.label,
      secondary: place.secondary ?? "",
      placeId: place.placeId ?? "",
      formattedAddress: place.formattedAddress ?? "",
      category: place.category ?? "",
    }))
  );
}

export function parseRecentPlaces(raw: string | null | undefined): ExplorePlace[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      if (typeof row.label !== "string" || typeof row.lat !== "number" || typeof row.lng !== "number") return [];
      if (!isUsableCoordinate(row.lat, row.lng) || row.label.trim().length < 2) return [];
      return [
        {
          lat: row.lat,
          lng: row.lng,
          label: row.label.trim(),
          secondary: typeof row.secondary === "string" && row.secondary.trim() ? row.secondary.trim() : undefined,
          placeId: typeof row.placeId === "string" && row.placeId.trim() ? row.placeId.trim() : undefined,
          formattedAddress:
            typeof row.formattedAddress === "string" && row.formattedAddress.trim()
              ? row.formattedAddress.trim()
              : undefined,
          category: typeof row.category === "string" && row.category.trim() ? row.category.trim() : undefined,
        },
      ];
    });
  } catch {
    return [];
  }
}
