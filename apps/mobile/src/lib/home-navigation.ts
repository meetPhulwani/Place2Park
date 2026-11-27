import type { QueryClient } from "@tanstack/react-query";

/**
 * Explore is the default screen of the (tabs) group (`app/(app)/(tabs)/index.tsx`).
 * Expo Router registers that as `/(app)/(tabs)`, matching Redirects and Saved navigation.
 * `/(app)/(tabs)/index` is not a registered href and produces Unmatched Route.
 */
export const EXPLORE_HOME_HREF = "/(app)/(tabs)";

/** Minimum gap between home taps so rapid presses share one navigation + refresh. */
export const EXPLORE_HOME_DEBOUNCE_MS = 800;

let lastExploreHomeAt = 0;

type ExploreHomeListener = () => void;
const exploreHomeListeners = new Set<ExploreHomeListener>();

/** Returns true when a home navigation + refresh should run. */
export function shouldTriggerExploreHome(now = Date.now(), windowMs = EXPLORE_HOME_DEBOUNCE_MS): boolean {
  if (now - lastExploreHomeAt < windowMs) return false;
  lastExploreHomeAt = now;
  return true;
}

/** Test helper. */
export function resetExploreHomeGate() {
  lastExploreHomeAt = 0;
}

export function exploreHomeQueryKey() {
  return ["explore"] as const;
}

/** Explore (and tests) subscribe so a home tap can refresh while the tab stays mounted. */
export function subscribeExploreHomeRefresh(listener: ExploreHomeListener) {
  exploreHomeListeners.add(listener);
  return () => {
    exploreHomeListeners.delete(listener);
  };
}

/** Returns true when at least one Explore listener handled the refresh. */
export function notifyExploreHomeRefresh(): boolean {
  if (exploreHomeListeners.size === 0) return false;
  for (const listener of exploreHomeListeners) listener();
  return true;
}

/** Mark Explore search queries stale and refetch them (active and inactive). */
export async function refreshExploreQueries(queryClient: QueryClient) {
  const key = exploreHomeQueryKey();
  await queryClient.invalidateQueries({ queryKey: key });
  await queryClient.refetchQueries({ queryKey: key, type: "all" });
}
