import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { NEARBY_RADIUS_KM } from "./listings";
import {
  WITHIN_5_KM,
  createRecentPlaces,
  defaultExploreFilters,
  destinationSearchCenter,
  exploreContentMode,
  exploreSearchCenter,
  exploreSearchDraft,
  hasExploreDestination,
  isUsableCoordinate,
  mapFitPoints,
  nearbyGpsCenter,
  parseRecentPlaces,
  serializeRecentPlaces,
  toggleBooleanFilter,
  toggleDistanceKm,
  toggleMinRating,
  toggleVehicleFilter,
} from "./explore-location";

describe("explore coordinates", () => {
  it("rejects the origin and keeps usable destination and device points separate", () => {
    assert.equal(isUsableCoordinate(0, 0), false);
    assert.equal(isUsableCoordinate(19.05, 72.83), true);
    const destination = { lat: 19.06, lng: 72.84, label: "Bandra" };
    const device = { lat: 19.05, lng: 72.83, accuracyMeters: 12 };
    assert.equal(hasExploreDestination(destination), true);
    assert.equal(hasExploreDestination(null), false);
    assert.deepEqual(destinationSearchCenter(destination), { lat: 19.06, lng: 72.84, label: "Bandra" });
    assert.equal(destinationSearchCenter(null), null);
    assert.deepEqual(nearbyGpsCenter(device), { lat: 19.05, lng: 72.83, label: "Current location" });
    assert.deepEqual(exploreSearchCenter(destination, device), {
      lat: 19.06,
      lng: 72.84,
      source: "destination",
      label: "Bandra",
    });
    assert.deepEqual(exploreSearchCenter(null, device), {
      lat: 19.05,
      lng: 72.83,
      source: "device",
      label: "Current location",
    });
    assert.equal(exploreSearchCenter({ lat: 0, lng: 0, label: "Bad" }, null), null);
    assert.deepEqual(mapFitPoints(destination, device), [
      { latitude: 19.06, longitude: 72.84 },
      { latitude: 19.05, longitude: 72.83 },
    ]);
  });

  it("keeps nearby and destination content modes separate", () => {
    assert.equal(exploreContentMode(false, "map"), "nearby");
    assert.equal(exploreContentMode(false, "list"), "nearby");
    assert.equal(exploreContentMode(true, "list"), "destination-list");
    assert.equal(exploreContentMode(true, "map"), "destination-map");
  });

  it("conditionally renders list and map on Explore", () => {
    const source = readFileSync(new URL("../../app/(app)/(tabs)/index.tsx", import.meta.url), "utf8");
    assert.match(source, /contentMode === "destination-map"/);
    assert.match(source, /contentMode === "destination-list"/);
    assert.match(source, /BrandHeader/);
    assert.match(source, /Current Location/);
    assert.match(source, /ExploreFiltersButton/);
    assert.match(source, /ExploreScheduleBar/);
    assert.match(source, /mapPreview/);
    assert.doesNotMatch(source, /hideLogo|hideBrand/);
    assert.doesNotMatch(source, /destination-map" && selected[\s\S]{0,120}ListingCard/);
  });
});

describe("explore filters", () => {
  it("builds API drafts for vehicle, amenities, rating, and radius", () => {
    const filters = {
      ...defaultExploreFilters(),
      vehicleType: toggleVehicleFilter(undefined, "CAR"),
      covered: toggleBooleanFilter(false),
      ev: toggleBooleanFilter(false),
      minRating: toggleMinRating(undefined, 4),
      maxDistanceKm: toggleDistanceKm(NEARBY_RADIUS_KM, WITHIN_5_KM),
    };
    assert.equal(filters.vehicleType, "CAR");
    assert.equal(toggleVehicleFilter("CAR", "CAR"), undefined);
    assert.equal(filters.covered, true);
    assert.equal(filters.ev, true);
    assert.equal(filters.minRating, 4);
    assert.equal(filters.maxDistanceKm, 5);
    assert.equal(toggleDistanceKm(5, WITHIN_5_KM), NEARBY_RADIUS_KM);

    const draft = exploreSearchDraft({ lat: 19.05, lng: 72.83 }, filters);
    assert.deepEqual(draft, {
      lat: 19.05,
      lng: 72.83,
      sort: "closest",
      maxDistanceKm: 5,
      covered: true,
      ev: true,
      vehicleType: "CAR",
      minRating: 4,
      start: undefined,
      durationMins: undefined,
    });
    const withSchedule = exploreSearchDraft(
      { lat: 19.05, lng: 72.83 },
      filters,
      { start: "2026-11-27T08:00:00.000Z", durationMins: 120 }
    );
    assert.equal(withSchedule?.start, "2026-11-27T08:00:00.000Z");
    assert.equal(withSchedule?.durationMins, 120);
    assert.equal(exploreSearchDraft({ lat: 0, lng: 0 }, filters), null);
  });

  it("keeps list and map filters on the same draft shape", () => {
    const car = exploreSearchDraft({ lat: 19.05, lng: 72.83 }, { ...defaultExploreFilters(), vehicleType: "BIKE" });
    const covered = exploreSearchDraft({ lat: 19.05, lng: 72.83 }, { ...defaultExploreFilters(), covered: true });
    assert.equal(car?.vehicleType, "BIKE");
    assert.equal(covered?.covered, true);
    assert.equal(car?.lat, covered?.lat);
    assert.equal(car?.lng, covered?.lng);
  });
});

describe("recent places", () => {
  it("saves successful places, dedupes, and clears history", () => {
    const recent = createRecentPlaces(5);
    recent.add({ lat: 19.05, lng: 72.83, label: "Bandra", secondary: "Mumbai" });
    recent.add({ lat: 19.12, lng: 72.84, label: "Andheri", secondary: "Mumbai" });
    recent.add({ lat: 19.05, lng: 72.83, label: "Bandra", secondary: "Mumbai" });
    recent.add({ lat: 0, lng: 0, label: "Nowhere" });
    assert.deepEqual(
      recent.list().map((item) => item.label),
      ["Bandra", "Andheri"]
    );
    const encoded = serializeRecentPlaces(recent.list());
    assert.deepEqual(parseRecentPlaces(encoded)[0]?.label, "Bandra");
    assert.deepEqual(parseRecentPlaces("not-json"), []);
    recent.clear();
    assert.deepEqual(recent.list(), []);
  });
});
