import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sortedListingImages } from "./listing-images.js";

describe("sortedListingImages", () => {
  it("orders cover first and drops empty urls", () => {
    const rows = sortedListingImages([
      { url: "https://res.cloudinary.com/demo/image/upload/b.jpg", sortOrder: 2 },
      { url: "", sortOrder: 0 },
      { url: "https://res.cloudinary.com/demo/image/upload/cover.jpg", sortOrder: 0 },
      { url: "https://res.cloudinary.com/demo/image/upload/a.jpg", sortOrder: 1 },
    ]);
    assert.deepEqual(
      rows.map((row) => row.url),
      [
        "https://res.cloudinary.com/demo/image/upload/cover.jpg",
        "https://res.cloudinary.com/demo/image/upload/a.jpg",
        "https://res.cloudinary.com/demo/image/upload/b.jpg",
      ]
    );
  });

  it("returns an empty list when no photos exist", () => {
    assert.deepEqual(sortedListingImages(undefined), []);
    assert.deepEqual(sortedListingImages([]), []);
  });
});
