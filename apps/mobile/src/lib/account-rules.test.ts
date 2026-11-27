import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PASSWORD_MESSAGE,
  PASSWORD_MISMATCH_MESSAGE,
  RESET_SENT_MESSAGE,
  confirmPasswordIssue,
  emailIssue,
  loginIssues,
  normalizeIndianMobile,
  passwordIssue,
  passwordRequirementStatus,
  resetIssues,
  signupIssues,
  signupPasswordsReady,
} from "./account-rules";

describe("account rules", () => {
  it("validates login before a request", () => {
    const empty = loginIssues("not-an-email", "");
    assert.equal(empty.email, "Enter a valid email.");
    assert.equal(empty.password, "Enter your password.");
    const ok = loginIssues("asha@place2park.test", "secret");
    assert.equal(ok.email, null);
    assert.equal(ok.password, null);
    assert.equal(loginIssues("asha@place2park.test", "x".repeat(101)).password, "Password must be 100 characters or fewer.");
  });

  it("follows the API password, phone, and signup rules", () => {
    assert.equal(passwordIssue("short"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("alllowercase1!"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("NoSpecial1"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("NoDigit!!A"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("Secret123!"), null);
    assert.deepEqual(passwordRequirementStatus("Ab1!xxxx"), {
      length: true,
      upper: true,
      digit: true,
      special: true,
    });
    assert.equal(passwordRequirementStatus("short").length, false);
    assert.equal(passwordRequirementStatus("alllowercase1!").upper, false);
    assert.equal(passwordRequirementStatus("NoDigit!!A").digit, false);
    assert.equal(passwordRequirementStatus("NoSpecial1").special, false);
    assert.equal(confirmPasswordIssue("Secret123!", "Secret123!"), null);
    assert.equal(confirmPasswordIssue("Secret123!", "Secret123"), PASSWORD_MISMATCH_MESSAGE);
    assert.equal(signupPasswordsReady("Secret123!", "Secret123!"), true);
    assert.equal(signupPasswordsReady("Secret123!", "other"), false);
    assert.equal(signupPasswordsReady("short", "short"), false);
    assert.equal(normalizeIndianMobile("9876543210"), "+919876543210");
    assert.equal(normalizeIndianMobile("+91 98765 43210"), "+919876543210");
    assert.equal(normalizeIndianMobile("12345"), null);
    const issues = signupIssues({ name: "A", email: "bad", password: "nope", confirmPassword: "else", phone: "111" });
    assert.ok(issues.name && issues.email && issues.password && issues.confirmPassword && issues.phone && issues.acceptTerms && issues.acceptPrivacy);
    const mismatch = signupIssues({
      name: "Asha Rao",
      email: "asha@place2park.test",
      password: "Secret123!",
      confirmPassword: "Secret123",
      phone: "9876543210",
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(mismatch.password, null);
    assert.equal(mismatch.confirmPassword, PASSWORD_MISMATCH_MESSAGE);
    const termsOnly = signupIssues({ name: "Asha Rao", email: "asha@place2park.test", password: "Secret123!", phone: "9876543210", acceptTerms: true });
    assert.equal(termsOnly.acceptTerms, null);
    assert.ok(termsOnly.acceptPrivacy);
    const privacyOnly = signupIssues({ name: "Asha Rao", email: "asha@place2park.test", password: "Secret123!", phone: "9876543210", acceptPrivacy: true });
    assert.ok(privacyOnly.acceptTerms);
    assert.equal(privacyOnly.acceptPrivacy, null);
    const both = signupIssues({
      name: "Asha Rao",
      email: "asha@place2park.test",
      password: "Secret123!",
      confirmPassword: "Secret123!",
      phone: "9876543210",
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(both.acceptTerms, null);
    assert.equal(both.acceptPrivacy, null);
    assert.equal(both.confirmPassword, null);
    const reset = resetIssues("short", "Secret123!");
    assert.ok(reset.token);
    assert.equal(reset.password, null);
    assert.equal(emailIssue("asha@place2park.test"), null);
    assert.equal(RESET_SENT_MESSAGE.includes("does not exist"), false);
    assert.match(RESET_SENT_MESSAGE, /does not confirm/i);
  });
});
