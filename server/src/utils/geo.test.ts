import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { haversineKm, isSearchCoordinate } from "./geo.js";

describe("search coordinates", () => {
  it("keeps real coordinates and rejects missing ones", () => {
    assert.equal(isSearchCoordinate(19.06, 72.83), true);
    assert.equal(isSearchCoordinate(0, 0), false);
    assert.equal(isSearchCoordinate(91, 72), false);
    assert.equal(isSearchCoordinate(Number.NaN, 72), false);
  });

  it("sorts two points by the shorter distance", () => {
    const origin = { lat: 19.06, lng: 72.83 };
    const near = haversineKm(origin.lat, origin.lng, 19.07, 72.84);
    const far = haversineKm(origin.lat, origin.lng, 19.2, 72.95);
    assert.ok(near < far);
    assert.ok(near < 2);
  });
});
