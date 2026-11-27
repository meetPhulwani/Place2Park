import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { categoryFromTypes } from "./google-places.js";

describe("google places helpers", () => {
  it("maps Google types to short category labels", () => {
    assert.equal(categoryFromTypes(["hospital", "point_of_interest"]), "Hospital");
    assert.equal(categoryFromTypes(["shopping_mall"]), "Shopping mall");
    assert.equal(categoryFromTypes(["train_station"]), "Railway station");
    assert.equal(categoryFromTypes(["unknown_type"]), "");
    assert.equal(categoryFromTypes(null), "");
  });
});
