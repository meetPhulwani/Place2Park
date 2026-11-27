import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  bankIssues,
  confirmationMatches,
  defaultNotifications,
  parseAccountSettings,
  passwordChangeIssues,
  profileIssues,
  toggleNotification,
  typedConfirmation,
  vehicleIssues,
} from "./settings";

describe("account settings", () => {
  it("loads website settings and keeps required notices on", () => {
    const settings = parseAccountSettings({
      role: "PROVIDER",
      status: "ACTIVE",
      joinedAt: "2026-01-02T00:00:00.000Z",
      hasPassword: true,
      googleConnected: false,
      notifications: { email: { promo: true, bookingConfirmed: false }, inApp: { product: true } },
      privacy: { showPublicHostName: false, marketingEmail: true },
      sessions: { description: "Signed in." },
    });
    assert.equal(settings.notifications.email.bookingConfirmed, true);
    assert.equal(settings.notifications.email.promo, true);
    assert.equal(settings.notifications.inApp.product, true);
    assert.equal(settings.notifications.inApp.bookingReminder, true);
    assert.equal(settings.privacy.showPublicHostName, false);
    assert.equal(settings.hasPassword, true);
  });

  it("writes a full preference object and refuses to turn off a required notice", () => {
    const next = toggleNotification(defaultNotifications(), "email", "bookingReminder", false);
    assert.equal(next.email.bookingReminder, false);
    assert.equal(next.inApp.bookingReminder, true);
    assert.equal(toggleNotification(next, "inApp", "payment", false).inApp.payment, true);
    assert.equal(Object.keys(next.email).length, 10);
  });

  it("requires the deletion word to be typed and blocks a pasted phrase", () => {
    assert.equal(typedConfirmation("", "CONFIRM"), "");
    assert.equal(typedConfirmation("CON", "CONF"), "CONF");
    assert.equal(confirmationMatches("CONFIRM"), true);
    assert.equal(confirmationMatches("confirm"), false);
  });

  it("checks profile, vehicle, password, and bank fields the way the API does", () => {
    assert.equal(profileIssues({ name: "A", phone: "" }).name, "Enter your name.");
    assert.equal(profileIssues({ name: "Asha Rao", phone: "9876543210" }).phone, null);
    assert.equal(vehicleIssues({ plate: "MH1", name: "" }), "Enter the vehicle number.");
    assert.equal(vehicleIssues({ plate: "MH02AB1234", name: "" }), "Enter the vehicle name.");
    assert.equal(vehicleIssues({ plate: "mh02ab1234", name: "city" }), null);
    const password = passwordChangeIssues({ current: "Old1!", next: "Newpass1!", confirm: "Newpass1!" });
    assert.equal(password.next, null);
    assert.equal(passwordChangeIssues({ current: "", next: "Newpass1!", confirm: "other" }).confirm, "Passwords do not match.");
    const bank = bankIssues({
      configured: false,
      accountHolder: "Asha Rao",
      bankName: "Example Bank",
      ifsc: "HDFC0001234",
      accountNumber: "123456789",
      confirmAccountNumber: "123456789",
      currentPassword: "",
    });
    assert.deepEqual(bank, {});
    assert.equal(
      bankIssues({
        configured: true,
        accountHolder: "Asha Rao",
        bankName: "Example Bank",
        ifsc: "HDFC0001234",
        accountNumber: "",
        confirmAccountNumber: "",
        currentPassword: "",
      }).currentPassword,
      "Enter your current password."
    );
  });
});
