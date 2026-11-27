import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { acceptedVehicleTypes, vehicleFits } from "./vehicle-fit.js";

describe("listing vehicle fit", () => {
  it("accepts only the vehicle types stored on the listing", () => {
    assert.deepEqual(acceptedVehicleTypes("CAR,BIKE"), ["CAR", "BIKE"]);
    assert.equal(vehicleFits("CAR", "CAR"), true);
    assert.equal(vehicleFits("CAR", "BIKE"), false);
    assert.equal(vehicleFits("BIKE", "CAR"), false);
    assert.equal(vehicleFits(undefined, "CAR"), true);
    assert.equal(vehicleFits("", "BIKE"), false);
  });
});
