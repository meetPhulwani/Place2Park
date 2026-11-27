import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { apiAssetOrigin, resolveMediaUrl } from "./media-url";

describe("media URL", () => {
  it("keeps absolute and cloudinary URLs", () => {
    assert.equal(resolveMediaUrl("https://cdn.example.com/a.jpg", "https://api.example.com/api"), "https://cdn.example.com/a.jpg");
    assert.equal(apiAssetOrigin("https://api.example.com/api"), "https://api.example.com");
  });

  it("prefixes local uploads with the API origin", () => {
    assert.equal(
      resolveMediaUrl("/uploads/abcdef0123456789.jpg", "https://api.example.com/api"),
      "https://api.example.com/uploads/abcdef0123456789.jpg"
    );
    assert.equal(resolveMediaUrl("/uploads/a.jpg", ""), "/uploads/a.jpg");
  });
});
