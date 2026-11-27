import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { canOpenProtectedApp, destinationFor } from "./navigation";
import { signedIn, signedOut, withChallenge, withGoogleRegistration } from "../services/session";
import type { AuthUser } from "../types/auth";

const user: AuthUser = { id: "abc", name: "Asha", email: "asha@place2park.test", role: "SEEKER", status: "ACTIVE" };

describe("auth navigation", () => {
  it("keeps signed-out people on login and signed-in people in the app", () => {
    assert.equal(destinationFor({ status: "loading" }), null);
    assert.equal(destinationFor(signedOut()), "/(auth)/login");
    assert.equal(canOpenProtectedApp(signedOut()), false);
    assert.equal(destinationFor(signedIn(user)), "/(app)");
    assert.equal(canOpenProtectedApp(signedIn(user)), true);
    assert.equal(
      destinationFor(
        withChallenge({
          purpose: "login",
          pendingToken: "pending-token-value-123456",
          maskedEmail: "a***@place2park.test",
          expiresAt: "2026-11-19T18:00:00.000Z",
          resendAvailableAt: "2026-11-19T17:46:00.000Z",
        })
      ),
      "/(auth)/verify-email"
    );
    assert.equal(
      destinationFor(
        withGoogleRegistration({
          registrationToken: "registration-token-123456",
          maskedEmail: "a***@place2park.test",
          expiresAt: "2026-11-19T18:00:00.000Z",
        })
      ),
      "/(auth)/google-role"
    );
  });

  it("switches tabs through the Expo Router emitter", () => {
    const source = readFileSync(new URL("../../app/(app)/(tabs)/_layout.tsx", import.meta.url), "utf8");
    assert.match(source, /emitter\.emit\(\{ type: "tabPress"/);
    assert.match(source, /navigateToTab\(route\.key\)/);
    assert.doesNotMatch(source, /navigation\.emit/);
    assert.match(source, /dock: \{\n    position: "absolute"/);
    assert.doesNotMatch(source, /dock: \{\n    flex:/);
    assert.match(source, /Platform\.OS === "android"/);
    assert.match(source, /tabBar=\{isAndroid \|\| provider \? \(\) => null/);
    assert.match(source, /isProviderRole/);
  });
});

describe("tab bar clearance", () => {
  it("sizes the floating bar to the pill plus the bottom safe inset", async () => {
    const { tabBarClearance, layout } = await import("../constants/theme");
    assert.equal(tabBarClearance(0), layout.tabBarHeight + layout.tabBarBottomMin);
    assert.equal(tabBarClearance(34), layout.tabBarHeight + 34);
  });
});

