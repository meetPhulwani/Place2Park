import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError } from "../api/client";
import {
  googleSignInUnavailableMessage,
  loginFailureMessage,
  mapsUnavailableMessage,
  sanitizeUserFacingError,
} from "./user-facing-errors";

describe("user-facing errors", () => {
  it("keeps actionable auth messages and hides env/config names", () => {
    assert.equal(loginFailureMessage(new ApiRequestError("Incorrect email or password.", 401)), "Incorrect email or password.");
    assert.equal(
      loginFailureMessage(new Error("Set EXPO_PUBLIC_API_URL to the API origin, including /api.")),
      "Can't reach the server. Please try again in a moment."
    );
    assert.doesNotMatch(
      sanitizeUserFacingError(new Error("Missing EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID"), "fallback"),
      /EXPO_PUBLIC_/
    );
    assert.doesNotMatch(
      loginFailureMessage(new ApiRequestError("Unrecognized keys: \"acceptTerms\", \"acceptPrivacy\"", 400)),
      /Unrecognized|acceptTerms/
    );
    assert.match(
      loginFailureMessage(new ApiRequestError("Unrecognized keys: \"acceptTerms\", \"acceptPrivacy\"", 400)),
      /update the app/i
    );
  });

  it("uses friendly Google and maps copy", () => {
    assert.equal(
      googleSignInUnavailableMessage("missing-config"),
      "Google sign-in is temporarily unavailable. Please use email and password."
    );
    assert.match(googleSignInUnavailableMessage("expo-go"), /Expo Go/);
    assert.match(mapsUnavailableMessage(), /Maps are temporarily unavailable/);
  });
});
