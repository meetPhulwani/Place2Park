import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { googleIdTokenAudiences } from "./google-identity.js";

describe("googleIdTokenAudiences", () => {
  it("requires at least the web client id for a usable audience list", () => {
    assert.deepEqual(googleIdTokenAudiences({}), []);
    assert.deepEqual(googleIdTokenAudiences({ webClientId: "  " }), []);
  });

  it("includes distinct web, iOS, and Android client ids", () => {
    assert.deepEqual(
      googleIdTokenAudiences({
        webClientId: "web.apps.googleusercontent.com",
        iosClientId: "ios.apps.googleusercontent.com",
        androidClientId: "android.apps.googleusercontent.com",
      }),
      ["web.apps.googleusercontent.com", "ios.apps.googleusercontent.com", "android.apps.googleusercontent.com"]
    );
  });

  it("dedupes identical client ids", () => {
    assert.deepEqual(
      googleIdTokenAudiences({
        webClientId: "same.apps.googleusercontent.com",
        iosClientId: "same.apps.googleusercontent.com",
        androidClientId: " android.apps.googleusercontent.com ",
      }),
      ["same.apps.googleusercontent.com", "android.apps.googleusercontent.com"]
    );
  });
});
