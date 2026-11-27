import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError } from "../api/client";
import {
  easProjectId,
  isExpoPushToken,
  pushRegistrationFailureReason,
  pushRuntimeSupported,
} from "./push-registration";

describe("push registration", () => {
  it("blocks Android Expo Go where remote push was removed", () => {
    assert.equal(pushRuntimeSupported({ platform: "android", isExpoGo: true }), false);
    assert.equal(pushRuntimeSupported({ platform: "ios", isExpoGo: true }), true);
    assert.equal(pushRuntimeSupported({ platform: "android", isExpoGo: false }), true);
  });

  it("accepts only Expo push token shapes", () => {
    assert.equal(isExpoPushToken("ExponentPushToken[abcXYZ-12]"), true);
    assert.equal(isExpoPushToken("ExpoPushToken[abcXYZ-12]"), true);
    assert.equal(isExpoPushToken("not-a-token"), false);
    assert.equal(isExpoPushToken(""), false);
  });

  it("reads the EAS project id from config", () => {
    assert.equal(easProjectId({ eas: { projectId: " ba75cc98-8251-44e2-9e63-ff5bd7ac4836 " } }), "ba75cc98-8251-44e2-9e63-ff5bd7ac4836");
    assert.equal(easProjectId({}, "fallback-id"), "fallback-id");
    assert.equal(easProjectId({}), "");
  });

  it("treats a missing push-token route as optional", () => {
    assert.equal(pushRegistrationFailureReason(new ApiRequestError("Not found.", 404)), "unsupported");
    assert.equal(pushRegistrationFailureReason(new ApiRequestError("Please log in to continue.", 401)), "failed");
    assert.equal(pushRegistrationFailureReason(new Error("offline")), "failed");
  });
});
