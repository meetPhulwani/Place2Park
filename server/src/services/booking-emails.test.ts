import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Booking, Payment, User } from "../models/index.js";
import {
  BOOKING_REMINDER_LEAD_MINS,
  cancellationReasonForRecipient,
  formatRefundStatusForEmail,
  resolveCancelInitiator,
  runBookingReminderSweep,
  sendCancelledBookingEmails,
  sendPaidBookingEmails,
  sendPaymentStatusEmail,
  sendBookingReminderIfEligible,
} from "./booking-emails.js";
import type { SmtpAuthConfig } from "./email.js";

const resendCfg: SmtpAuthConfig = {
  SMTP_HOST: "",
  SMTP_PORT: 0,
  SMTP_USER: "",
  SMTP_PASS: "",
  RESEND_API_KEY: "re_test_secret_should_never_appear",
  EMAIL_FROM: "Place2Park <hello@place2park.app>",
  // Pin aliases so a developer .env override cannot change assertions.
  RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER: "booking-confirmation-driver",
  RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST: "new-booking-request-host",
  RESEND_TEMPLATE_BOOKING_CANCELLED: "booking-cancelled",
  RESEND_TEMPLATE_BOOKING_REMINDER: "booking-reminder",
  RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE: "payment-status-update",
};

describe("paid booking template emails", () => {
  let memory: MongoMemoryServer;

  before(async () => {
    memory = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 } });
    await mongoose.connect(memory.getUri());
  });

  after(async () => {
    await mongoose.disconnect();
    await memory.stop();
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Booking.deleteMany({}), Payment.deleteMany({})]);
  });

  it("sends driver and host templates after payment data is present and never includes access codes", async () => {
    const driver = await User.create({
      name: "Driver One",
      email: "driver.one@place2park.app",
      passwordHash: "x",
      role: "SEEKER",
      phone: "+919876543210",
    });
    const host = await User.create({
      name: "Host One",
      email: "host.one@place2park.app",
      passwordHash: "x",
      role: "PROVIDER",
      phone: "+919876543211",
    });
    const booking = {
      _id: new mongoose.Types.ObjectId(),
      code: "P2P9ABC",
      userId: driver._id,
      hostId: host._id,
      start: new Date("2026-11-28T09:30:00.000Z"),
      end: new Date("2026-11-28T11:30:00.000Z"),
      vehicleType: "CAR",
      vehiclePlate: "MH02AB1234",
      totalAmount: 52500,
      hostEarning: 45000,
      accessCode: "SHOULD-NOT-APPEAR",
      spaceId: { title: "Bandra basement" },
    };
    const posted: unknown[] = [];
    await sendPaidBookingEmails(booking, {
      cfg: resendCfg,
      isProd: true,
      fetch: async (_url, init) => {
        posted.push(JSON.parse(String(init.body)));
        return { ok: true, status: 200, json: async () => ({ id: `msg_${posted.length}` }) } as Response;
      },
    });
    assert.equal(posted.length, 2);
    const blob = JSON.stringify(posted);
    assert.match(blob, /booking-confirmation-driver/);
    assert.match(blob, /new-booking-request-host/);
    assert.match(blob, /P2P9ABC/);
    assert.match(blob, /Bandra basement/);
    assert.match(blob, /AMOUNT_PAID/);
    assert.match(blob, /HOST_EARNINGS/);
    assert.doesNotMatch(blob, /SHOULD-NOT-APPEAR|accessCode|ACCESS_CODE/);
    assert.doesNotMatch(blob, /re_test_secret_should_never_appear/);
  });

  it("does not send booking confirmation templates when Resend is not configured", async () => {
    const driver = await User.create({
      name: "Driver Two",
      email: "driver.two@place2park.app",
      passwordHash: "x",
      role: "SEEKER",
      phone: "+919876543212",
    });
    const host = await User.create({
      name: "Host Two",
      email: "host.two@place2park.app",
      passwordHash: "x",
      role: "PROVIDER",
      phone: "+919876543213",
    });
    let calls = 0;
    await sendPaidBookingEmails(
      {
        _id: new mongoose.Types.ObjectId(),
        code: "P2P8XYZ",
        userId: driver._id,
        hostId: host._id,
        start: new Date(),
        end: new Date(Date.now() + 3600000),
        totalAmount: 10000,
        hostEarning: 9000,
        spaceId: { title: "Powai" },
      },
      {
        cfg: { ...resendCfg, RESEND_API_KEY: "" },
        isProd: true,
        fetch: async () => {
          calls += 1;
          return { ok: true, status: 200, json: async () => ({ id: "nope" }) } as Response;
        },
      }
    );
    assert.equal(calls, 0);
  });
});

describe("cancel / reminder / payment status template emails", () => {
  let memory: MongoMemoryServer;
  let driverId: mongoose.Types.ObjectId;
  let hostId: mongoose.Types.ObjectId;

  before(async () => {
    memory = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 } });
    await mongoose.connect(memory.getUri("parkly-email-lifecycle"));
  });

  after(async () => {
    await mongoose.disconnect();
    await memory.stop();
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Booking.deleteMany({}), Payment.deleteMany({})]);
    const driver = await User.create({
      name: "Driver Life",
      email: "driver.life@place2park.app",
      passwordHash: "x",
      role: "SEEKER",
      phone: "+919800000001",
    });
    const host = await User.create({
      name: "Host Life",
      email: "host.life@place2park.app",
      passwordHash: "x",
      role: "PROVIDER",
      phone: "+919800000002",
    });
    driverId = driver._id as mongoose.Types.ObjectId;
    hostId = host._id as mongoose.Types.ObjectId;
  });

  function captureFetch(posted: unknown[], keys: string[]) {
    return async (_url: string, init: RequestInit) => {
      keys.push(String(new Headers(init.headers).get("Idempotency-Key")));
      posted.push(JSON.parse(String(init.body)));
      return { ok: true, status: 200, json: async () => ({ id: `msg_${posted.length}` }) } as Response;
    };
  }

  it("maps refund labels without claiming success early", () => {
    assert.equal(formatRefundStatusForEmail("PROCESSED"), "Refund completed");
    assert.match(formatRefundStatusForEmail("PENDING"), /awaiting payment provider/i);
    assert.doesNotMatch(formatRefundStatusForEmail("PENDING"), /completed|successful/i);
    assert.equal(formatRefundStatusForEmail(null), "No refund applicable");
  });

  it("resolves seeker / provider / admin initiators and recipient-facing reasons", () => {
    assert.equal(
      resolveCancelInitiator({ byUserId: "a", isAdmin: true, driverId: "d", hostId: "h" }),
      "admin"
    );
    assert.equal(
      resolveCancelInitiator({ byUserId: "h", isAdmin: false, driverId: "d", hostId: "h" }),
      "provider"
    );
    assert.equal(
      resolveCancelInitiator({ byUserId: "d", isAdmin: false, driverId: "d", hostId: "h" }),
      "seeker"
    );
    assert.equal(cancellationReasonForRecipient("seeker", "driver"), "You cancelled this booking");
    assert.equal(cancellationReasonForRecipient("seeker", "host"), "Cancelled by the driver");
    assert.equal(cancellationReasonForRecipient("admin", "driver"), "Cancelled by Place2Park support");
    assert.equal(cancellationReasonForRecipient("provider", "driver"), "Cancelled by the parking host");
  });

  it("emails driver and host on seeker cancel with pending refund copy", async () => {
    const posted: unknown[] = [];
    const keys: string[] = [];
    const bookingId = new mongoose.Types.ObjectId();
    await sendCancelledBookingEmails(
      {
        _id: bookingId,
        code: "P2PCAN1",
        userId: driverId,
        hostId,
        start: new Date("2026-12-01T04:00:00.000Z"),
        end: new Date("2026-12-01T06:00:00.000Z"),
        totalAmount: 10000,
        hostEarning: 9000,
        spaceId: { title: "Andheri lot" },
      },
      { initiator: "seeker", refundStatus: "PENDING" },
      { cfg: resendCfg, isProd: true, fetch: captureFetch(posted, keys) }
    );
    assert.equal(posted.length, 2);
    const blob = JSON.stringify(posted);
    assert.match(blob, /booking-cancelled/);
    assert.match(blob, /Refund requested/);
    assert.doesNotMatch(blob, /Refund completed/);
    assert.ok(keys.includes(`booking-cancelled/${bookingId}/driver`));
    assert.ok(keys.includes(`booking-cancelled/${bookingId}/host`));
  });

  it("emails both parties on admin cancel with confirmed refund status", async () => {
    const posted: unknown[] = [];
    await sendCancelledBookingEmails(
      {
        _id: new mongoose.Types.ObjectId(),
        code: "P2PADM1",
        userId: driverId,
        hostId,
        start: new Date("2026-12-02T04:00:00.000Z"),
        end: new Date("2026-12-02T06:00:00.000Z"),
        totalAmount: 10000,
        hostEarning: 9000,
        cancelReason: "Cancelled by Place2Park support",
        spaceId: { title: "Worli" },
      },
      { initiator: "admin", refundStatus: "PROCESSED" },
      { cfg: resendCfg, isProd: true, fetch: captureFetch(posted, []) }
    );
    assert.equal(posted.length, 2);
    assert.match(JSON.stringify(posted), /Refund completed/);
    assert.match(JSON.stringify(posted), /Place2Park support/);
  });

  it("emails provider-initiated cancel to affected driver with host copy", async () => {
    const posted: unknown[] = [];
    await sendCancelledBookingEmails(
      {
        _id: new mongoose.Types.ObjectId(),
        code: "P2PHST1",
        userId: driverId,
        hostId,
        start: new Date("2026-12-03T04:00:00.000Z"),
        end: new Date("2026-12-03T06:00:00.000Z"),
        totalAmount: 10000,
        hostEarning: 9000,
        spaceId: { title: "Juhu" },
      },
      { initiator: "provider", refundStatus: null },
      { cfg: resendCfg, isProd: true, fetch: captureFetch(posted, []) }
    );
    assert.equal(posted.length, 2);
    assert.match(JSON.stringify(posted), /Cancelled by the parking host/);
    assert.match(JSON.stringify(posted), /No refund applicable/);
  });

  it("sends verified payment success / fail / pending / refunded templates with correct references", async () => {
    const posted: { template: { id: string; variables: Record<string, string> } }[] = [];
    const keys: string[] = [];
    const booking = {
      _id: new mongoose.Types.ObjectId(),
      code: "P2PPAY1",
      userId: driverId,
      hostId,
      start: new Date(),
      end: new Date(Date.now() + 3600000),
      totalAmount: 52500,
      hostEarning: 45000,
      spaceId: { title: "BKC" },
    };
    const deps = { cfg: resendCfg, isProd: true, fetch: captureFetch(posted, keys) };
    await sendPaymentStatusEmail(
      {
        booking,
        paymentStatus: "Successful",
        amountPaise: 52500,
        paymentReference: "pay_ok",
        paymentMessage: "Your payment was verified successfully.",
        statusKey: "PAID",
        paymentId: "pay_ok",
      },
      deps
    );
    await sendPaymentStatusEmail(
      {
        booking,
        paymentStatus: "Failed",
        amountPaise: 52500,
        paymentReference: "order_fail",
        paymentMessage: "Your payment could not be completed.",
        statusKey: "FAILED",
        paymentId: "order_fail",
      },
      deps
    );
    await sendPaymentStatusEmail(
      {
        booking,
        paymentStatus: "Refund pending",
        amountPaise: 52500,
        paymentReference: "rfnd_pending",
        paymentMessage: "A refund was requested. It is not complete until the payment provider confirms it.",
        statusKey: "REFUND_PENDING",
        paymentId: "pay_ok",
      },
      deps
    );
    await sendPaymentStatusEmail(
      {
        booking,
        paymentStatus: "Refunded",
        amountPaise: 52500,
        paymentReference: "rfnd_done",
        paymentMessage: "Your refund was confirmed by the payment provider.",
        statusKey: "REFUNDED",
        paymentId: "pay_ok",
      },
      deps
    );
    assert.equal(posted.length, 4);
    assert.ok(posted.every((row) => row.template.id === "payment-status-update"));
    assert.equal(posted[0]?.template.variables.PAYMENT_REFERENCE, "pay_ok");
    assert.equal(posted[0]?.template.variables.AMOUNT, "₹525");
    assert.match(posted[2]?.template.variables.PAYMENT_MESSAGE ?? "", /not complete until/i);
    assert.deepEqual(keys, [
      "payment-status-update/pay_ok/PAID",
      "payment-status-update/order_fail/FAILED",
      "payment-status-update/pay_ok/REFUND_PENDING",
      "payment-status-update/pay_ok/REFUNDED",
    ]);
  });

  it("sends a reminder for a confirmed paid upcoming booking and skips duplicates", async () => {
    const start = new Date(Date.now() + (BOOKING_REMINDER_LEAD_MINS - 10) * 60_000);
    const booking = await Booking.create({
      code: "P2PREM1",
      userId: driverId,
      hostId,
      spaceId: new mongoose.Types.ObjectId(),
      start,
      end: new Date(start.getTime() + 2 * 3600000),
      durationMins: 120,
      status: "CONFIRMED",
      vehicleType: "CAR",
      vehiclePlate: "MH01ZZ9999",
      accessCode: "SECRET99",
      baseAmount: 10000,
      serviceFee: 500,
      totalAmount: 10500,
      platformFee: 1000,
      hostEarning: 9000,
    });
    await Payment.create({
      bookingId: booking._id,
      provider: "RAZORPAY",
      orderId: "order_rem",
      paymentId: "pay_rem",
      amount: 10500,
      status: "PAID",
    });
    const posted: unknown[] = [];
    const keys: string[] = [];
    const deps = { cfg: resendCfg, isProd: true, fetch: captureFetch(posted, keys) };
    assert.equal(await sendBookingReminderIfEligible(String(booking._id), deps), "sent");
    assert.equal(await sendBookingReminderIfEligible(String(booking._id), deps), "skipped");
    const sweep = await runBookingReminderSweep(deps);
    assert.equal(sweep.sent, 0);
    assert.equal(posted.length, 1);
    const blob = JSON.stringify(posted);
    assert.match(blob, /booking-reminder/);
    assert.doesNotMatch(blob, /SECRET99|accessCode|ACCESS_CODE/);
    assert.deepEqual(keys, [`booking-reminder/${booking._id}`]);
  });

  it("does not remind cancelled, unpaid, or outside-window bookings", async () => {
    const soon = new Date(Date.now() + 20 * 60_000);
    const far = new Date(Date.now() + (BOOKING_REMINDER_LEAD_MINS + 120) * 60_000);
    const cancelled = await Booking.create({
      code: "P2PREMX",
      userId: driverId,
      hostId,
      spaceId: new mongoose.Types.ObjectId(),
      start: soon,
      end: new Date(soon.getTime() + 3600000),
      durationMins: 60,
      status: "CANCELLED",
      accessCode: "1",
      baseAmount: 1000,
      serviceFee: 50,
      totalAmount: 1050,
      platformFee: 100,
      hostEarning: 900,
    });
    const unpaid = await Booking.create({
      code: "P2PREMU",
      userId: driverId,
      hostId,
      spaceId: new mongoose.Types.ObjectId(),
      start: soon,
      end: new Date(soon.getTime() + 3600000),
      durationMins: 60,
      status: "CONFIRMED",
      accessCode: "2",
      baseAmount: 1000,
      serviceFee: 50,
      totalAmount: 1050,
      platformFee: 100,
      hostEarning: 900,
    });
    await Payment.create({
      bookingId: unpaid._id,
      provider: "RAZORPAY",
      orderId: "order_unpaid",
      amount: 1050,
      status: "CREATED",
    });
    const distant = await Booking.create({
      code: "P2PREMF",
      userId: driverId,
      hostId,
      spaceId: new mongoose.Types.ObjectId(),
      start: far,
      end: new Date(far.getTime() + 3600000),
      durationMins: 60,
      status: "CONFIRMED",
      accessCode: "3",
      baseAmount: 1000,
      serviceFee: 50,
      totalAmount: 1050,
      platformFee: 100,
      hostEarning: 900,
    });
    await Payment.create({
      bookingId: distant._id,
      provider: "RAZORPAY",
      orderId: "order_far",
      paymentId: "pay_far",
      amount: 1050,
      status: "PAID",
    });
    let calls = 0;
    const deps = {
      cfg: resendCfg,
      isProd: true,
      fetch: async () => {
        calls += 1;
        return { ok: true, status: 200, json: async () => ({ id: "x" }) } as Response;
      },
    };
    assert.equal(await sendBookingReminderIfEligible(String(cancelled._id), deps), "skipped");
    assert.equal(await sendBookingReminderIfEligible(String(unpaid._id), deps), "claimed_failed");
    assert.equal(await sendBookingReminderIfEligible(String(distant._id), deps), "skipped");
    assert.equal(calls, 0);
  });
});
