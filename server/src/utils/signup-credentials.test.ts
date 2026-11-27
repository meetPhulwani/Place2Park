import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { passwordIssue, PASSWORD_MESSAGE } from "./password.js";
import { normalizeIndianMobile } from "./phone.js";
import { deliverVerificationCode } from "../services/email.js";
import { otpResendWaitMs } from "../services/email-otp.js";
import { signupSchema } from "./validation.js";

describe("signup credentials", () => {
  it("requires an uppercase letter, a number, a special character, and 8 characters", () => {
    assert.equal(passwordIssue("short1!"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("lowercase1!"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("NoNumber!"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("NoSpecial1"), PASSWORD_MESSAGE);
    assert.equal(passwordIssue("GoodPass1!"), null);
  });

  it("accepts Indian mobiles and stores them as +91", () => {
    assert.equal(normalizeIndianMobile("9876543210"), "+919876543210");
    assert.equal(normalizeIndianMobile("+91 98765 43210"), "+919876543210");
    assert.equal(normalizeIndianMobile("09876543210"), "+919876543210");
    assert.equal(normalizeIndianMobile("12345"), null);
    assert.equal(normalizeIndianMobile("5876543210"), null);
  });

  it("accepts signup without bank details and rejects bank fields on the payload", () => {
    const ok = signupSchema.safeParse({
      name: "Aarav Mehta",
      email: "aarav@example.com",
      password: "GoodPass1!",
      phone: "9876543210",
      role: "SEEKER",
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(ok.success, true);
    if (ok.success) assert.equal("accountNumber" in ok.data, false);
    const base = { name: "Aarav Mehta", email: "aarav@example.com", password: "GoodPass1!", phone: "9876543210", role: "SEEKER" as const };
    assert.equal(signupSchema.safeParse(base).success, false);
    assert.equal(signupSchema.safeParse({ ...base, acceptTerms: true }).success, false);
    assert.equal(signupSchema.safeParse({ ...base, acceptPrivacy: true }).success, false);
    const withBank = signupSchema.safeParse({
      name: "Aarav Mehta",
      email: "aarav@example.com",
      password: "GoodPass1!",
      phone: "9876543210",
      accountNumber: "123456789012",
      ifsc: "HDFC0001234",
    });
    assert.equal(withBank.success, false);
  });

  it("rejects a weak password or a missing phone and accepts a valid signup", () => {
    const weak = signupSchema.safeParse({
      name: "Aarav Mehta",
      email: "aarav@example.com",
      password: "password",
      phone: "9876543210",
    });
    assert.equal(weak.success, false);

    const missingPhone = signupSchema.safeParse({
      name: "Aarav Mehta",
      email: "aarav@example.com",
      password: "GoodPass1!",
      phone: "",
    });
    assert.equal(missingPhone.success, false);

    const ok = signupSchema.safeParse({
      name: "Aarav Mehta",
      email: "Aarav@Example.com",
      password: "GoodPass1!",
      phone: "9876543210",
      acceptTerms: true,
      acceptPrivacy: true,
    });
    assert.equal(ok.success, true);
    if (ok.success) {
      assert.equal(ok.data.phone, "+919876543210");
      assert.equal(ok.data.email, "aarav@example.com");
    }
  });

  it("does not write the verification code to logs when email is not configured", async () => {
    const lines: string[] = [];
    await assert.rejects(
      () =>
        deliverVerificationCode(
          { email: "aarav@gmail.com", code: "123456" },
          { isProd: false, cfg: { SMTP_HOST: "", SMTP_PORT: 0, SMTP_USER: "", SMTP_PASS: "" }, log: (msg) => lines.push(msg) }
        ),
      /Email is not configured/
    );
    assert.equal(lines.some((line) => line.includes("123456")), false);
  });

  it("freezes the next code for one minute after a send", () => {
    const sentAt = new Date("2026-10-31T12:00:00.000Z");
    assert.equal(otpResendWaitMs(sentAt, sentAt.getTime() + 1_000), 59_000);
    assert.equal(otpResendWaitMs(sentAt, sentAt.getTime() + 60_000), 0);
    assert.equal(otpResendWaitMs(null), 0);
  });

  it("sends the code through the mailer without logging it", async () => {
    const lines: string[] = [];
    let sentOtp = "";
    const result = await deliverVerificationCode(
      { email: "aarav@gmail.com", code: "654321", userName: "Aarav" },
      {
        isProd: true,
        cfg: {
          SMTP_HOST: "smtp.example.com",
          SMTP_PORT: 587,
          SMTP_USER: "mailer@place2park.app",
          SMTP_PASS: "secret",
          EMAIL_FROM: "Place2Park <mailer@place2park.app>",
          RESEND_API_KEY: "re_test",
        },
        send: async (msg) => {
          sentOtp = String(msg.template?.variables?.OTP ?? msg.text ?? "");
        },
        log: (msg) => lines.push(msg),
      }
    );
    assert.equal(result.provider, "delegate");
    assert.equal(sentOtp.includes("654321"), true);
    assert.equal(lines.some((line) => line.includes("654321")), false);
  });
});
