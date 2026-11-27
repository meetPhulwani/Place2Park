import * as SecureStore from "expo-secure-store";
import { createRecentPlaces, parseRecentPlaces, serializeRecentPlaces, type ExplorePlace } from "../lib/explore-location";

const KEY = "place2park.recent_places";
const memory = createRecentPlaces(8);
let hydrated = false;

export async function hydrateRecentPlaces(): Promise<ExplorePlace[]> {
  if (hydrated) return memory.list();
  const raw = await SecureStore.getItemAsync(KEY).catch(() => null);
  memory.replace(parseRecentPlaces(raw));
  hydrated = true;
  return memory.list();
}

export function listRecentPlaces(): ExplorePlace[] {
  return memory.list();
}

export async function rememberRecentPlace(place: ExplorePlace): Promise<ExplorePlace[]> {
  await hydrateRecentPlaces();
  memory.add(place);
  const next = memory.list();
  await SecureStore.setItemAsync(KEY, serializeRecentPlaces(next)).catch(() => undefined);
  return next;
}

export async function clearRecentPlaces(): Promise<void> {
  memory.clear();
  hydrated = true;
  await SecureStore.deleteItemAsync(KEY).catch(() => undefined);
}
