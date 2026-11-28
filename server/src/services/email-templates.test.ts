import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  DEFAULT_RESEND_TEMPLATES,
  resolveResendTemplateId,
  sendBookingCancelledEmail,
  sendBookingReminderEmail,
  sendDriverBookingConfirmation,
  sendEmailVerification,
  sendHostBookingRequest,
  sendPasswordResetEmail,
  sendPaymentStatusUpdateEmail,
  sendWelcomeEmail,
} from "./email-templates.js";
import { RESEND_EMAILS_URL, type SmtpAuthConfig } from "./email.js";

const resendCfg: SmtpAuthConfig = {
  SMTP_HOST: "",
  SMTP_PORT: 0,
  SMTP_USER: "",
  SMTP_PASS: "",
  RESEND_API_KEY: "re_test_secret_should_never_appear",
  EMAIL_FROM: "Place2Park <hello@place2park.app>",
  // Pin contract aliases so a local .env (e.g. parking-confirmation) cannot change assertions.
  RESEND_TEMPLATE_EMAIL_VERIFICATION: DEFAULT_RESEND_TEMPLATES.emailVerification,
  RESEND_TEMPLATE_WELCOME: DEFAULT_RESEND_TEMPLATES.welcome,
  RESEND_TEMPLATE_PASSWORD_RESET: DEFAULT_RESEND_TEMPLATES.passwordReset,
  RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER: DEFAULT_RESEND_TEMPLATES.bookingConfirmationDriver,
  RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST: DEFAULT_RESEND_TEMPLATES.newBookingRequestHost,
  RESEND_TEMPLATE_BOOKING_CANCELLED: DEFAULT_RESEND_TEMPLATES.bookingCancelled,
  RESEND_TEMPLATE_BOOKING_REMINDER: DEFAULT_RESEND_TEMPLATES.bookingReminder,
  RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE: DEFAULT_RESEND_TEMPLATES.paymentStatusUpdate,
};

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

describe("Resend template registry", () => {
  it("defaults to the published verification UUID and alias templates", () => {
    assert.equal(DEFAULT_RESEND_TEMPLATES.emailVerification, "e0b754c8-b34f-411f-88f2-831bc9b24daf");
    assert.equal(DEFAULT_RESEND_TEMPLATES.welcome, "welcome-email");
    assert.equal(DEFAULT_RESEND_TEMPLATES.passwordReset, "password-reset");
    assert.equal(DEFAULT_RESEND_TEMPLATES.bookingConfirmationDriver, "booking-confirmation-driver");
    assert.equal(DEFAULT_RESEND_TEMPLATES.newBookingRequestHost, "new-booking-request-host");
    assert.equal(DEFAULT_RESEND_TEMPLATES.bookingCancelled, "booking-cancelled");
    assert.equal(DEFAULT_RESEND_TEMPLATES.bookingReminder, "booking-reminder");
    assert.equal(DEFAULT_RESEND_TEMPLATES.paymentStatusUpdate, "payment-status-update");

    // Isolate from a developer .env that may map different Resend aliases.
    const overrideKeys = [
      "RESEND_TEMPLATE_EMAIL_VERIFICATION",
      "RESEND_TEMPLATE_WELCOME",
      "RESEND_TEMPLATE_PASSWORD_RESET",
      "RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER",
      "RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST",
      "RESEND_TEMPLATE_BOOKING_CANCELLED",
      "RESEND_TEMPLATE_BOOKING_REMINDER",
      "RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE",
    ] as const;
    const saved = Object.fromEntries(overrideKeys.map((key) => [key, process.env[key]]));
    for (const key of overrideKeys) delete process.env[key];
    try {
      const bare = { SMTP_HOST: "", SMTP_PORT: 0, SMTP_USER: "", SMTP_PASS: "" };
      assert.equal(resolveResendTemplateId("emailVerification", bare), DEFAULT_RESEND_TEMPLATES.emailVerification);
      assert.equal(resolveResendTemplateId("welcome", bare), "welcome-email");
      assert.equal(resolveResendTemplateId("passwordReset", bare), "password-reset");
      assert.equal(resolveResendTemplateId("bookingConfirmationDriver", bare), "booking-confirmation-driver");
      assert.equal(resolveResendTemplateId("newBookingRequestHost", bare), "new-booking-request-host");
      assert.equal(resolveResendTemplateId("bookingCancelled", bare), "booking-cancelled");
      assert.equal(resolveResendTemplateId("bookingReminder", bare), "booking-reminder");
      assert.equal(resolveResendTemplateId("paymentStatusUpdate", bare), "payment-status-update");
    } finally {
      for (const key of overrideKeys) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  });

  it("allows env overrides and treats an explicit empty override as disabled", () => {
    assert.equal(
      resolveResendTemplateId("welcome", { ...resendCfg, RESEND_TEMPLATE_WELCOME: "custom-welcome" }),
      "custom-welcome"
    );
    assert.equal(resolveResendTemplateId("welcome", { ...resendCfg, RESEND_TEMPLATE_WELCOME: "" }), "");
  });
});

describe("sendEmailVerification template", () => {
  it("posts template id and variables without html/text and without logging the OTP", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const logs: string[] = [];
    await sendEmailVerification(
      { to: "driver@place2park.app", userName: "Aarav", otp: "654321", expiryTime: "5 minutes" },
      {
        cfg: resendCfg,
        isProd: true,
        requestId: "verify-1",
        log: (line) => logs.push(line),
        fetch: async (url, init) => {
          calls.push({ url, init });
          return jsonResponse(200, { id: "msg_verify" });
        },
      }
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, RESEND_EMAILS_URL);
    const body = JSON.parse(String(calls[0]?.init.body));
    assert.equal(body.from, resendCfg.EMAIL_FROM);
    assert.deepEqual(body.to, ["driver@place2park.app"]);
    assert.equal(body.html, undefined);
    assert.equal(body.text, undefined);
    assert.deepEqual(body.template, {
      id: DEFAULT_RESEND_TEMPLATES.emailVerification,
      variables: { USER_NAME: "Aarav", OTP: "654321", EXPIRY_TIME: "5 minutes" },
    });
    assert.equal(new Headers(calls[0]?.init.headers).get("Idempotency-Key"), "verify-1");
    assert.equal(logs.some((line) => line.includes("654321")), false);
    assert.equal(logs.some((line) => line.includes("re_test_secret_should_never_appear")), false);
  });

  it("fails when the verification template is disabled and does not fall back to HTML", async () => {
    let calls = 0;
    await assert.rejects(
      () =>
        sendEmailVerification(
          { to: "driver@place2park.app", userName: "Aarav", otp: "111111" },
          {
            cfg: { ...resendCfg, RESEND_TEMPLATE_EMAIL_VERIFICATION: "" },
            isProd: true,
            fetch: async () => {
              calls += 1;
              return jsonResponse(200, { id: "should-not-send" });
            },
          }
        ),
      /template.*not configured/i
    );
    assert.equal(calls, 0);
  });

  it("surfaces Resend errors and rejects responses without a message id", async () => {
    await assert.rejects(
      () =>
        sendEmailVerification(
          { to: "driver@place2park.app", userName: "Aarav", otp: "222222" },
          {
            cfg: resendCfg,
            isProd: true,
            fetch: async () => jsonResponse(422, { name: "validation_error", message: "template not found" }),
          }
        ),
      /Resend 422/
    );
    await assert.rejects(
      () =>
        sendEmailVerification(
          { to: "driver@place2park.app", userName: "Aarav", otp: "333333" },
          {
            cfg: resendCfg,
            isProd: true,
            fetch: async () => jsonResponse(200, {}),
          }
        ),
      /message id/i
    );
  });

  it("fails closed when Resend is not configured", async () => {
    await assert.rejects(
      () =>
        sendEmailVerification(
          { to: "driver@place2park.app", userName: "Aarav", otp: "444444" },
          {
            cfg: { ...resendCfg, RESEND_API_KEY: "" },
            isProd: true,
          }
        ),
      /Resend is not configured/
    );
  });
});

describe("welcome / password-reset / booking templates", () => {
  it("sends welcome with USER_NAME and idempotency key welcome/{userId}", async () => {
    const keys: string[] = [];
    await sendWelcomeEmail(
      { to: "new@place2park.app", userName: "Neha", userId: "user-9" },
      {
        cfg: resendCfg,
        isProd: true,
        fetch: async (_url, init) => {
          keys.push(String(new Headers(init.headers).get("Idempotency-Key")));
          const body = JSON.parse(String(init.body));
          assert.deepEqual(body.template, {
            id: "welcome-email",
            variables: { USER_NAME: "Neha" },
          });
          assert.equal(body.text, undefined);
          return jsonResponse(200, { id: "msg_welcome" });
        },
      }
    );
    assert.deepEqual(keys, ["welcome/user-9"]);
  });

  it("skips welcome when Resend is missing instead of inventing HTML", async () => {
    const result = await sendWelcomeEmail(
      { to: "new@place2park.app", userName: "Neha", userId: "user-9" },
      { cfg: { ...resendCfg, RESEND_API_KEY: "" }, isProd: true }
    );
    assert.equal(result.skipped, true);
  });

  it("sends password reset with RESET_URL and never logs the token", async () => {
    const logs: string[] = [];
    const token = "reset-token-fixture-abc";
    const resetUrl = `https://www.place2park.me/reset-password?token=${token}`;
    let posted = "";
    await sendPasswordResetEmail(
      { to: "driver@place2park.app", userName: "Aarav", resetUrl, expiryTime: "30 minutes" },
      {
        cfg: resendCfg,
        isProd: true,
        log: (line) => logs.push(line),
        fetch: async (_url, init) => {
          posted = String(init.body);
          return jsonResponse(200, { id: "msg_reset" });
        },
      }
    );
    const body = JSON.parse(posted);
    assert.equal(body.template.id, "password-reset");
    assert.equal(body.template.variables.RESET_URL, resetUrl);
    assert.equal(body.template.variables.USER_NAME, "Aarav");
    assert.equal(body.template.variables.EXPIRY_TIME, "30 minutes");
    assert.equal(body.text, undefined);
    assert.equal(logs.some((line) => line.includes(token)), false);
    assert.doesNotMatch(JSON.stringify(logs), /reset-token-fixture/);
  });

  it("sends driver and host booking templates with real money fields and no access code", async () => {
    const posted: unknown[] = [];
    await sendDriverBookingConfirmation(
      {
        to: "driver@place2park.app",
        userName: "Driver",
        bookingReference: "P2P-1",
        parkingLocation: "Bandra spot",
        bookingDate: "Sat, 28 Nov 2026",
        startTime: "3:00 pm",
        endTime: "5:00 pm",
        vehicleDetails: "CAR · MH02AB1234",
        amountPaid: "₹525",
        bookingId: "bk-1",
      },
      {
        cfg: resendCfg,
        isProd: true,
        fetch: async (_url, init) => {
          posted.push(JSON.parse(String(init.body)));
          assert.equal(new Headers(init.headers).get("Idempotency-Key"), "booking-confirmation-driver/bk-1");
          return jsonResponse(200, { id: "msg_driver" });
        },
      }
    );
    await sendHostBookingRequest(
      {
        to: "host@place2park.app",
        hostName: "Host",
        bookingReference: "P2P-1",
        driverName: "Driver",
        parkingLocation: "Bandra spot",
        bookingDate: "Sat, 28 Nov 2026",
        startTime: "3:00 pm",
        endTime: "5:00 pm",
        hostEarnings: "₹450",
        bookingId: "bk-1",
      },
      {
        cfg: resendCfg,
        isProd: true,
        fetch: async (_url, init) => {
          posted.push(JSON.parse(String(init.body)));
          assert.equal(new Headers(init.headers).get("Idempotency-Key"), "new-booking-request-host/bk-1");
          return jsonResponse(200, { id: "msg_host" });
        },
      }
    );
    const driver = posted[0] as { template: { id: string; variables: Record<string, string> } };
    const host = posted[1] as { template: { id: string; variables: Record<string, string> } };
    assert.equal(driver.template.id, "booking-confirmation-driver");
    assert.equal(driver.template.variables.AMOUNT_PAID, "₹525");
    assert.equal(host.template.id, "new-booking-request-host");
    assert.equal(host.template.variables.HOST_EARNINGS, "₹450");
    assert.doesNotMatch(JSON.stringify(posted), /accessCode|ACCESS_CODE|gate.?code/i);
  });

  it("sends booking-cancelled / booking-reminder / payment-status-update with exact variables", async () => {
    const posted: { id: string; variables: Record<string, string> }[] = [];
    const keys: string[] = [];
    const capture = async (_url: string, init: RequestInit) => {
      keys.push(String(new Headers(init.headers).get("Idempotency-Key")));
      posted.push(JSON.parse(String(init.body)).template);
      return jsonResponse(200, { id: `msg_${posted.length}` });
    };
    await sendBookingCancelledEmail(
      {
        to: "driver@place2park.app",
        userName: "Driver",
        bookingReference: "P2P-9",
        parkingLocation: "Bandra",
        bookingDate: "Sat, 28 Nov 2026",
        startTime: "3:00 pm",
        endTime: "5:00 pm",
        cancellationReason: "You cancelled this booking",
        refundStatus: "Refund requested — awaiting payment provider confirmation",
        bookingId: "bk-cancel",
        recipientRole: "driver",
      },
      { cfg: resendCfg, isProd: true, fetch: capture }
    );
    await sendBookingReminderEmail(
      {
        to: "driver@place2park.app",
        userName: "Driver",
        bookingReference: "P2P-9",
        parkingLocation: "Bandra",
        bookingDate: "Sat, 28 Nov 2026",
        startTime: "3:00 pm",
        endTime: "5:00 pm",
        vehicleDetails: "CAR · MH01AA1111",
        bookingId: "bk-remind",
      },
      { cfg: resendCfg, isProd: true, fetch: capture }
    );
    await sendPaymentStatusUpdateEmail(
      {
        to: "driver@place2park.app",
        userName: "Driver",
        bookingReference: "P2P-9",
        paymentStatus: "Successful",
        amount: "₹525",
        paymentDate: "Sat, 28 Nov 2026, 2:00 pm",
        paymentReference: "pay_abc",
        paymentMessage: "Your payment was verified successfully.",
        idempotencyKey: "pay_abc/PAID",
      },
      { cfg: resendCfg, isProd: true, fetch: capture }
    );
    assert.equal(posted[0]?.id, "booking-cancelled");
    assert.deepEqual(Object.keys(posted[0]?.variables ?? {}).sort(), [
      "BOOKING_DATE",
      "BOOKING_REFERENCE",
      "CANCELLATION_REASON",
      "END_TIME",
      "PARKING_LOCATION",
      "REFUND_STATUS",
      "START_TIME",
      "USER_NAME",
    ]);
    assert.equal(posted[1]?.id, "booking-reminder");
    assert.equal(posted[1]?.variables.VEHICLE_DETAILS, "CAR · MH01AA1111");
    assert.doesNotMatch(JSON.stringify(posted[1]), /accessCode|ACCESS_CODE/i);
    assert.equal(posted[2]?.id, "payment-status-update");
    assert.deepEqual(Object.keys(posted[2]?.variables ?? {}).sort(), [
      "AMOUNT",
      "BOOKING_REFERENCE",
      "PAYMENT_DATE",
      "PAYMENT_MESSAGE",
      "PAYMENT_REFERENCE",
      "PAYMENT_STATUS",
      "USER_NAME",
    ]);
    assert.deepEqual(keys, [
      "booking-cancelled/bk-cancel/driver",
      "booking-reminder/bk-remind",
      "payment-status-update/pay_abc/PAID",
    ]);
  });

  it("prefers RESEND_FROM_EMAIL when sending templates", async () => {
    let from = "";
    await sendWelcomeEmail(
      { to: "new@place2park.app", userName: "Neha", userId: "u1" },
      {
        cfg: {
          ...resendCfg,
          RESEND_FROM_EMAIL: "Place2Park <mailer@place2park.app>",
          EMAIL_FROM: "Place2Park <legacy@place2park.app>",
        },
        isProd: true,
        fetch: async (_url, init) => {
          from = JSON.parse(String(init.body)).from;
          return jsonResponse(200, { id: "msg_from" });
        },
      }
    );
    assert.equal(from, "Place2Park <mailer@place2park.app>");
  });
});
