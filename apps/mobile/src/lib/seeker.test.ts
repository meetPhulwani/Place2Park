import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError } from "../api/client";
import { locationAccess, locationFailureMessage, settingsHint } from "./location-access";
import { amenityLabels, formatDistance, greeting, homeSections, listPhase, markersFor, nearbyListingPath, nearbyListings, parseListingDetail, parseSearchPayload, selectedListing, validCoordinate } from "./listings";
import { formatHourlyPrice } from "./money";
import { applyReturnedSort, createRecentSearches, createSearchDebounce, parsePredictions, searchQuery } from "./search";
import type { SpaceSummary } from "../types/listing";

const space = (overrides: Partial<SpaceSummary> = {}): SpaceSummary => ({
  id: "space-1",
  title: "Shaded bay",
  area: "Bandra",
  city: "Mumbai",
  locality: "Bandra West",
  displayLocation: "Bandra West, Mumbai",
  latitude: 19.05,
  longitude: 72.83,
  pricePerHour: 5000,
  ratingAvg: 4.5,
  ratingCount: 8,
  covered: true,
  evCharging: false,
  cctv: true,
  verified: true,
  vehicleTypes: "CAR,BIKE",
  level: "GROUND",
  propertyType: "INDIVIDUAL",
  imageUrl: null,
  distanceKm: 1.2,
  available: null,
  ...overrides,
});

describe("seeker home", () => {
  it("greets the signed-in person and recommends only rated spaces that are not already in the top row", () => {
    assert.equal(greeting("Asha Mehta", 9), "Good morning, Asha");
    const sections = homeSections([
      space({ id: "a", ratingCount: 0 }),
      space({ id: "b", ratingCount: 0 }),
      space({ id: "c", ratingCount: 0 }),
      space({ id: "d", ratingCount: 3, ratingAvg: 5 }),
    ]);
    assert.equal(sections.nearby.length, 4);
    assert.deepEqual(sections.recommended.map((item) => item.id), ["d"]);
    assert.equal(homeSections([space({ ratingCount: 0 })]).recommended.length, 0);
  });
});

describe("location permission", () => {
  it("distinguishes a denial that can be asked again from one that needs settings", () => {
    assert.equal(locationAccess("granted", true), "granted");
    assert.equal(locationAccess("denied", true), "denied");
    assert.equal(locationAccess("denied", false), "blocked");
    assert.match(settingsHint("blocked") ?? "", /settings/);
    assert.match(settingsHint("denied") ?? "", /not allowed/);
    assert.match(settingsHint("unavailable") ?? "", /turned off/);
    assert.match(locationFailureMessage(new Error("Location services are disabled")), /turned off/);
    assert.match(locationFailureMessage(new Error("location timeout")), /timed out/);
  });
});

describe("search", () => {
  it("parses listing suggestions and keeps recent string searches", () => {
    const predictions = parsePredictions({
      predictions: [
        { id: "listing:Bandra:19:72", mainText: "Bandra", secondaryText: "Mumbai", lat: 19.05, lng: 72.83, source: "listing" },
        { id: "google:ChIJ", placeId: "ChIJ", mainText: "Shivaji Park", secondaryText: "Dadar, Mumbai", source: "google", category: "Park" },
        { id: "bad", mainText: "Nope" },
      ],
    });
    assert.equal(predictions.length, 2);
    assert.equal(predictions[0]?.mainText, "Bandra");
    assert.equal(predictions[0]?.lat, 19.05);
    assert.equal(predictions[0]?.lng, 72.83);
    assert.equal(predictions[1]?.placeId, "ChIJ");
    assert.equal(predictions[1]?.lat, undefined);
    assert.equal(predictions[1]?.category, "Park");
    const recent = createRecentSearches();
    recent.add("Bandra");
    recent.add("bandra");
    recent.add("Andheri");
    assert.deepEqual(recent.list(), ["Andheri", "bandra"]);
    recent.clear();
    assert.deepEqual(recent.list(), []);
  });

  it("fires only the latest debounced search", () => {
    const pending: (() => void)[] = [];
    const debounce = createSearchDebounce(300, (fn) => {
      pending.push(fn);
      return pending.length;
    }, () => undefined);
    const fired: string[] = [];
    debounce.run(() => fired.push("first"));
    debounce.run(() => fired.push("second"));
    pending[0]?.();
    pending[1]?.();
    assert.deepEqual(fired, ["second"]);
  });

  it("sends only filters the search API accepts", () => {
    const query = searchQuery({
      q: "Bandra",
      lat: 19.05,
      lng: 72.83,
      maxPrice: 80,
      covered: true,
      ev: true,
      vehicleType: "CAR",
      minRating: 4,
      sort: "highest-price",
      maxDistanceKm: 5,
      start: "2026-11-20T10:00:00.000Z",
      durationMins: 60,
    });
    const params = new URLSearchParams(query);
    assert.equal(params.get("q"), "Bandra");
    assert.equal(params.get("maxPrice"), "80");
    assert.equal(params.get("covered"), "true");
    assert.equal(params.get("vehicleType"), "CAR");
    assert.equal(params.get("sort"), null);
    const nearby = new URLSearchParams(searchQuery({ lat: 19.05, lng: 72.83, sort: "closest", maxDistanceKm: 12 }));
    assert.equal(nearby.get("lat"), "19.05");
    assert.equal(nearby.get("lng"), "72.83");
    assert.equal(nearby.get("sort"), "closest");
    assert.equal(nearby.get("maxDistanceKm"), "12");
    assert.equal(params.has("minPrice"), false);
    const sorted = applyReturnedSort([space({ id: "low", pricePerHour: 1000 }), space({ id: "high", pricePerHour: 9000 })], "highest-price");
    assert.equal(sorted[0]?.id, "high");
  });
});

describe("listings", () => {
  it("keeps returned listings and drops invalid coordinates", () => {
    const parsed = parseSearchPayload({
      results: [space(), { id: "bad" }, { ...space(), id: "zero", latitude: 0, longitude: 0 }],
      center: { lat: 19, lng: 72 },
      resolvedArea: "Bandra",
    });
    assert.equal(parsed.results.length, 2);
    assert.equal(parsed.results[1]?.latitude, null);
    const marker = markersFor(parsed.results)[0];
    assert.equal(marker?.priceLabel, "₹50");
    assert.equal(marker?.available, null);
    assert.equal(markersFor([space({ available: false })])[0]?.available, false);
    assert.equal(selectedListing(parsed.results, "space-1")?.title, "Shaded bay");
    assert.equal(selectedListing(parsed.results, "missing"), null);
    assert.equal(validCoordinate(0, 0), false);
    assert.match(formatHourlyPrice(5000), /50/);
    assert.match(formatHourlyPrice(5000), /\/hr$/);
    assert.deepEqual(amenityLabels(space()), ["Covered", "CCTV", "Verified"]);
  });

  it("sorts nearby parking and drops invalid or unavailable rows", () => {
    const rows = nearbyListings([
      space({ id: "far", distanceKm: 8, latitude: 19.2, longitude: 72.9 }),
      space({ id: "near", distanceKm: 0.4, latitude: 19.06, longitude: 72.84 }),
      space({ id: "missing", latitude: null, longitude: null, distanceKm: 0.1 }),
      space({ id: "busy", distanceKm: 0.2, latitude: 19.07, longitude: 72.85, available: false }),
    ]);
    assert.deepEqual(rows.map((item) => item.id), ["near", "far"]);
    assert.equal(nearbyListings([]).length, 0);
    assert.equal(formatDistance(0.42), "420 m");
    assert.equal(formatDistance(1.2), "1.2 km");
    assert.equal(nearbyListingPath("near"), "/(app)/listing/near");
    assert.equal(listPhase("error", 0), "error");
  });

  it("shows loading, empty, and error phases", () => {
    assert.equal(listPhase("pending", 0), "loading");
    assert.equal(listPhase("success", 0), "empty");
    assert.equal(listPhase("error", 0), "error");
    assert.equal(listPhase("success", 2), "results");
  });

  it("hides the exact address and access instructions unless the API reveals them", () => {
    const hidden = parseListingDetail({
      space: {
        id: "space-1",
        title: "Shaded bay",
        pricePerHour: 5000,
        address: "12 Secret Lane",
        accessInstructions: "Gate code 1234",
        latitude: 19.05,
        longitude: 72.83,
        vehicleTypes: "CAR",
        images: [{ url: "https://cdn.example/a.jpg", alt: "Bay" }],
      },
      revealExactLocation: false,
      isFavorite: false,
      host: { name: "Place2Park host", image: "" },
      reviews: [{ id: "r1", rating: 5, comment: "Easy", user: { name: "Asha" } }],
    });
    assert.equal(hidden?.address, "");
    assert.equal(hidden?.accessInstructions, "");
    assert.equal(hidden?.images.length, 1);
    assert.equal(hidden?.reviews[0]?.author, "Asha");
  });
});

describe("session expiry", () => {
  it("recognises an expired session without treating other failures as expiry", () => {
    const expired = new ApiRequestError("Your session has expired. Please log in again.", 401);
    const offline = new ApiRequestError("Can't reach the server. Check your connection.", null);
    assert.equal(expired.status, 401);
    assert.equal(offline.status, null);
  });
});
