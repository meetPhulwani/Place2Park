import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyOtpBackspace, applyOtpBoxChange, digitsOnly, isChallengeExpired, resendWaitMs } from "./otp";

describe("email code timing", () => {
  it("keeps the resend cooldown and treats an expired code as unusable", () => {
    const now = Date.parse("2026-11-19T17:45:30.000Z");
    assert.equal(resendWaitMs("2026-11-19T17:46:00.000Z", now), 30_000);
    assert.equal(resendWaitMs("2026-11-19T17:45:00.000Z", now), 0);
    assert.equal(isChallengeExpired("2026-11-19T17:45:00.000Z", now), true);
    assert.equal(isChallengeExpired("2026-11-19T18:00:00.000Z", now), false);
  });

  it("accepts a pasted code", () => {
    assert.equal(digitsOnly("12 34-56 78"), "123456");
  });
});

describe("otp box autofill and editing", () => {
  it("treats a multi-digit autofill or paste as one atomic code", () => {
    const result = applyOtpBoxChange("", 0, "12 34-56");
    assert.equal(result.code, "123456");
    assert.equal(result.focusIndex, 5);
    assert.equal(result.bulk, true);
  });

  it("replaces any existing digits when autofill supplies the full OTP", () => {
    const result = applyOtpBoxChange("999", 2, "654321");
    assert.equal(result.code, "654321");
    assert.equal(result.bulk, true);
  });

  it("writes a single typed digit and advances focus", () => {
    const first = applyOtpBoxChange("", 0, "1");
    assert.deepEqual(first, { code: "1", focusIndex: 1, bulk: false });
    const second = applyOtpBoxChange(first.code, 1, "2");
    assert.deepEqual(second, { code: "12", focusIndex: 2, bulk: false });
  });

  it("allows editing a middle digit without clearing the rest", () => {
    const result = applyOtpBoxChange("123456", 2, "9");
    assert.equal(result.code, "129456");
    assert.equal(result.focusIndex, 3);
    assert.equal(result.bulk, false);
  });

  it("moves backspace from an empty box onto the previous digit", () => {
    const result = applyOtpBackspace("12", 2);
    assert.ok(result);
    assert.equal(result.code, "1");
    assert.equal(result.focusIndex, 1);
  });

  it("ignores backspace when the focused box still has a digit", () => {
    assert.equal(applyOtpBackspace("12", 1), null);
  });

  it("rejects incomplete and non-digit OTP fragments via digitsOnly length", () => {
    assert.equal(digitsOnly("12ab"), "12");
    assert.equal(digitsOnly("1234567"), "123456");
    assert.notEqual(digitsOnly("12345").length, 6);
  });
});
