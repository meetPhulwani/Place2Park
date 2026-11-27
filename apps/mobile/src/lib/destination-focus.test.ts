import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { DESTINATION_FOCUS_LATITUDE_DELTA, parsePlaceDetails, parsePredictions, parseSuggestPlacesPayload } from "./search";

describe("destination place search", () => {
  it("keeps Google autocomplete rows without coordinates until Place Details", () => {
    const payload = parseSuggestPlacesPayload({
      predictions: [
        {
          id: "google:ChIJabc",
          placeId: "ChIJabc",
          mainText: "Kokilaben Hospital",
          secondaryText: "Andheri West, Mumbai",
          category: "Hospital",
          source: "google",
        },
      ],
      sessionToken: "sess",
      provider: "google",
    });
    assert.equal(payload.provider, "google");
    assert.equal(payload.predictions[0]?.placeId, "ChIJabc");
    assert.equal(payload.predictions[0]?.lat, undefined);
    assert.equal(parsePredictions({ predictions: [{ id: "x", mainText: "Nope" }] }).length, 0);
  });

  it("accepts Place Details coordinates and rejects Null Island", () => {
    assert.deepEqual(
      parsePlaceDetails({
        placeId: "ChIJabc",
        name: "Shivaji Park",
        formattedAddress: "Shivaji Park, Dadar, Mumbai",
        lat: 19.0269,
        lng: 72.8397,
        category: "Park",
      }),
      {
        placeId: "ChIJabc",
        name: "Shivaji Park",
        formattedAddress: "Shivaji Park, Dadar, Mumbai",
        lat: 19.0269,
        lng: 72.8397,
        category: "Park",
      }
    );
    assert.equal(parsePlaceDetails({ placeId: "x", name: "Bad", formattedAddress: "Bad", lat: 0, lng: 0 }), null);
  });

  it("uses a street-level destination camera delta", () => {
    assert.ok(DESTINATION_FOCUS_LATITUDE_DELTA <= 0.012);
    assert.ok(DESTINATION_FOCUS_LATITUDE_DELTA >= 0.004);
    const map = readFileSync(new URL("../components/seeker/parking-map.tsx", import.meta.url), "utf8");
    assert.match(map, /DESTINATION_FOCUS_LATITUDE_DELTA/);
    assert.doesNotMatch(map, /fitToCoordinates\(points/);
  });
});
