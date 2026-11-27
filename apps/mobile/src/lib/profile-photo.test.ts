import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { profilePhotoUpload } from "./profile-photo";

describe("profile photo upload", () => {
  it("accepts gallery assets without a mime type or file extension", () => {
    const part = profilePhotoUpload({ uri: "content://media/external/images/media/42" });
    assert.deepEqual(part, { uri: "content://media/external/images/media/42", name: "profile.jpg", type: "image/jpeg" });
  });

  it("normalises image/jpg and rejects oversized files", () => {
    assert.deepEqual(profilePhotoUpload({ uri: "file:///tmp/a.jpg", mimeType: "image/jpg" }), {
      uri: "file:///tmp/a.jpg",
      name: "profile.jpg",
      type: "image/jpeg",
    });
    assert.deepEqual(profilePhotoUpload({ uri: "file:///tmp/a.png", mimeType: "image/png", fileName: "shot.png" }), {
      uri: "file:///tmp/a.png",
      name: "profile.png",
      type: "image/png",
    });
    assert.equal("error" in profilePhotoUpload({ uri: "file:///tmp/a.jpg", fileSize: 6 * 1024 * 1024 }), true);
  });
});
