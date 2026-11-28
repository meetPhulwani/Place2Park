import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFileSync } from "node:fs";
import {
  MAX_LISTING_PHOTOS,
  compatibilityFromVehicles,
  vehiclesFromCompatibility,
} from "./listing-form.js";

describe("listing vehicle compatibility mapping", () => {
  it("maps Car / Scooty-Bike / Both onto existing CAR and BIKE API values", () => {
    assert.deepEqual(vehiclesFromCompatibility("car"), ["CAR"]);
    assert.deepEqual(vehiclesFromCompatibility("bike"), ["BIKE"]);
    assert.deepEqual(vehiclesFromCompatibility("both"), ["CAR", "BIKE"]);
    assert.equal(compatibilityFromVehicles(["CAR"]), "car");
    assert.equal(compatibilityFromVehicles(["BIKE"]), "bike");
    assert.equal(compatibilityFromVehicles(["CAR", "BIKE"]), "both");
    assert.equal(compatibilityFromVehicles([]), "car");
  });

  it("keeps the listing form on multi-select photos and selection cards", () => {
    assert.equal(MAX_LISTING_PHOTOS, 8);
    const form = readFileSync(new URL("../../app/(app)/host/listing-form.tsx", import.meta.url), "utf8");
    assert.match(form, /ListingPhotos/);
    assert.match(form, /Vehicle Type/);
    assert.match(form, /vehiclesFromCompatibility/);
    assert.match(form, /Verify and Publish/);
    assert.match(form, /Pending Verification/);
    assert.doesNotMatch(form, /setPublish/);
    const photos = readFileSync(new URL("../components/host/listing-photos.tsx", import.meta.url), "utf8");
    assert.match(photos, /allowsMultipleSelection:\s*true/);
    assert.match(photos, /selectionLimit/);
    assert.match(photos, /Cover/);
  });
});
