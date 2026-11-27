import { randomUUID } from "node:crypto";
import { env } from "../config/env.js";
import { timeouts } from "../config/timeouts.js";

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";

export type GooglePlaceSuggestion = {
  placeId: string;
  mainText: string;
  secondaryText: string;
  category: string;
};

export type GooglePlaceDetails = {
  placeId: string;
  name: string;
  formattedAddress: string;
  lat: number;
  lng: number;
  category: string;
};

function placesApiKey() {
  return String(env.GOOGLE_MAPS_API_KEY ?? "").trim();
}

export function googlePlacesConfigured() {
  return placesApiKey().length > 0;
}

export function newPlacesSessionToken() {
  return randomUUID();
}

function placeText(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "object" && value !== null && typeof (value as { text?: unknown }).text === "string") {
    return String((value as { text: string }).text).trim();
  }
  return "";
}

const CATEGORY_LABELS: Record<string, string> = {
  hospital: "Hospital",
  doctor: "Clinic",
  shopping_mall: "Shopping mall",
  store: "Store",
  restaurant: "Restaurant",
  cafe: "Cafe",
  university: "College",
  school: "School",
  train_station: "Railway station",
  transit_station: "Transit station",
  bus_station: "Bus station",
  airport: "Airport",
  lodging: "Hotel",
  park: "Park",
  tourist_attraction: "Attraction",
  street_address: "Address",
  premise: "Building",
  subpremise: "Building",
  point_of_interest: "Place",
  establishment: "Place",
};

export function categoryFromTypes(types: unknown): string {
  if (!Array.isArray(types)) return "";
  for (const type of types) {
    if (typeof type !== "string") continue;
    const label = CATEGORY_LABELS[type];
    if (label) return label;
  }
  return "";
}

async function googleFetch(url: string, init: RequestInit) {
  const key = placesApiKey();
  if (!key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeouts.googleMs);
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...(init.headers ?? {}),
        "X-Goog-Api-Key": key,
        "Content-Type": "application/json",
      },
    });
    if (!response.ok) {
      if (process.env.NODE_ENV !== "production") {
        console.warn("[place2park] Google Places HTTP", response.status);
      }
      return null;
    }
    return (await response.json()) as unknown;
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn("[place2park] Google Places request failed", err instanceof Error ? err.message : "error");
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** India-restricted autocomplete. Returns suggestions without inventing coordinates. */
export async function autocompleteIndiaPlaces(input: string, sessionToken?: string): Promise<{
  status: "ok" | "empty" | "unavailable";
  suggestions: GooglePlaceSuggestion[];
  sessionToken: string;
}> {
  const query = input.trim();
  const token = sessionToken?.trim() || newPlacesSessionToken();
  if (query.length < 2) return { status: "empty", suggestions: [], sessionToken: token };
  if (!googlePlacesConfigured()) return { status: "unavailable", suggestions: [], sessionToken: token };

  const payload = await googleFetch(AUTOCOMPLETE_URL, {
    method: "POST",
    headers: {
      "X-Goog-FieldMask":
        "suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat,suggestions.placePrediction.types",
    },
    body: JSON.stringify({
      input: query,
      includedRegionCodes: ["in"],
      sessionToken: token,
      languageCode: "en",
    }),
  });
  if (!payload || typeof payload !== "object") return { status: "unavailable", suggestions: [], sessionToken: token };

  const suggestionsRaw = (payload as { suggestions?: unknown }).suggestions;
  if (!Array.isArray(suggestionsRaw)) return { status: "empty", suggestions: [], sessionToken: token };

  const seen = new Set<string>();
  const suggestions: GooglePlaceSuggestion[] = [];
  for (const row of suggestionsRaw) {
    if (!row || typeof row !== "object") continue;
    const prediction = (row as { placePrediction?: Record<string, unknown> }).placePrediction;
    if (!prediction) continue;
    const placeId = typeof prediction.placeId === "string" ? prediction.placeId.trim() : "";
    if (!placeId || seen.has(placeId)) continue;
    const mainText = placeText(prediction.structuredFormat ? (prediction.structuredFormat as { mainText?: unknown }).mainText : prediction.mainText) || placeText(prediction.text);
    if (!mainText) continue;
    const secondaryText = placeText(
      prediction.structuredFormat ? (prediction.structuredFormat as { secondaryText?: unknown }).secondaryText : prediction.secondaryText
    );
    seen.add(placeId);
    suggestions.push({
      placeId,
      mainText,
      secondaryText,
      category: categoryFromTypes(prediction.types),
    });
    if (suggestions.length >= 8) break;
  }

  return { status: suggestions.length ? "ok" : "empty", suggestions, sessionToken: token };
}

/** Place Details for one selected suggestion. Coordinates come from Google, never a city table. */
export async function indiaPlaceDetails(placeId: string, sessionToken?: string): Promise<GooglePlaceDetails | null> {
  const rawId = placeId.trim();
  if (!rawId || !googlePlacesConfigured()) return null;
  const id = rawId.startsWith("places/") ? rawId.slice("places/".length) : rawId;
  const token = sessionToken?.trim() || "";
  const params = new URLSearchParams({ languageCode: "en" });
  if (token) params.set("sessionToken", token);
  const encodedId = encodeURIComponent(id);
  const url = `https://places.googleapis.com/v1/places/${encodedId}?${params.toString()}`;
  const payload = await googleFetch(url, {
    method: "GET",
    headers: {
      "X-Goog-FieldMask": "id,displayName,formattedAddress,location,types",
    },
  });
  if (!payload || typeof payload !== "object") return null;
  const body = payload as {
    id?: string;
    displayName?: unknown;
    formattedAddress?: unknown;
    location?: { latitude?: unknown; longitude?: unknown };
    types?: unknown;
  };
  const lat = typeof body.location?.latitude === "number" ? body.location.latitude : NaN;
  const lng = typeof body.location?.longitude === "number" ? body.location.longitude : NaN;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || (lat === 0 && lng === 0)) return null;
  const name = placeText(body.displayName) || placeText(body.formattedAddress);
  if (!name) return null;
  return {
    placeId: typeof body.id === "string" && body.id.trim() ? body.id.trim() : id,
    name,
    formattedAddress: placeText(body.formattedAddress) || name,
    lat,
    lng,
    category: categoryFromTypes(body.types),
  };
}
