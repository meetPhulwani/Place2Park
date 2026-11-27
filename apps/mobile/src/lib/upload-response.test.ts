import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError } from "../api/client";
import { assertUploadSuccess } from "./upload-response";

describe("upload response helpers", () => {
  it("reads a successful account photo payload", () => {
    const data = assertUploadSuccess({
      status: 200,
      payload: { success: true, data: { image: "https://cdn.example.com/a.jpg" } },
    });
    assert.equal(data.image, "https://cdn.example.com/a.jpg");
  });

  it("surfaces the server message when storage fails", () => {
    assert.throws(
      () =>
        assertUploadSuccess({
          status: 503,
          payload: { success: false, message: "We couldn't store that photo. Try again shortly." },
        }),
      (error: unknown) =>
        error instanceof ApiRequestError && error.message.includes("couldn't store that photo") && error.status === 503
    );
  });
});
