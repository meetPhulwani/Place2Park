import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  detectInstalledUpiApps,
  isUpiDeepLink,
  pickDefaultUpiApp,
  platformSupportsUpiIntent,
  razorpayAppsForSelection,
  UPI_APP_CATALOG,
} from "./upi-apps.js";

describe("upi app selection", () => {
  it("defaults to Google Pay when installed", () => {
    assert.equal(pickDefaultUpiApp(UPI_APP_CATALOG), "google_pay");
    assert.equal(pickDefaultUpiApp(UPI_APP_CATALOG.filter((app) => app.id !== "google_pay")), "phonepe");
    assert.equal(pickDefaultUpiApp([]), null);
  });

  it("supports UPI intent detection on Android only", () => {
    assert.equal(platformSupportsUpiIntent("android"), true);
    assert.equal(platformSupportsUpiIntent("ios"), false);
  });

  it("filters to installed apps and prefers Google Pay", async () => {
    const result = await detectInstalledUpiApps(async (url) => url.startsWith("phonepe://") || url.startsWith("paytmmp://"), "android");
    assert.deepEqual(
      result.installed.map((app) => app.id),
      ["phonepe", "paytm"]
    );
    assert.equal(result.selectedId, "phonepe");
    assert.match(String(result.message), /Google Pay is not installed/);
  });

  it("surfaces a clear message when no UPI apps are installed", async () => {
    const result = await detectInstalledUpiApps(async () => false, "android");
    assert.equal(result.installed.length, 0);
    assert.equal(result.selectedId, null);
    assert.match(String(result.message), /No supported UPI apps/);
  });

  it("orders Razorpay app codes with the selected app first", () => {
    const installed = UPI_APP_CATALOG.filter((app) => app.id === "google_pay" || app.id === "phonepe");
    assert.deepEqual(razorpayAppsForSelection(installed, "phonepe"), ["phonepe", "google_pay"]);
  });

  it("recognises UPI deep links for WebView handoff", () => {
    assert.equal(isUpiDeepLink("upi://pay?pa=x"), true);
    assert.equal(isUpiDeepLink("tez://upi/pay"), true);
    assert.equal(isUpiDeepLink("https://api.razorpay.com"), false);
  });
});
