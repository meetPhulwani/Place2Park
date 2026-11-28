import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Booking, Payment, ParkingSpace, User } from "../models/index.js";
import { failBookingPayment } from "./bookings.js";
import { applyRefundEvent, verifyWebhookSignature, webhookSignature } from "./payments.js";
import { webhook } from "../controllers/payments.controller.js";
import type { SmtpAuthConfig } from "./email.js";

const WEBHOOK_SECRET = "payment_email_webhook_secret";
const resendCfg: SmtpAuthConfig = {
  SMTP_HOST: "",
  SMTP_PORT: 0,
  SMTP_USER: "",
  SMTP_PASS: "",
  RESEND_API_KEY: "re_test_secret_should_never_appear",
  EMAIL_FROM: "Place2Park <hello@place2park.app>",
  RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER: "booking-confirmation-driver",
  RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST: "new-booking-request-host",
  RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE: "payment-status-update",
};

describe("payment status email triggers", () => {
  let memory: MongoMemoryServer;
  let driverId: mongoose.Types.ObjectId;
  let hostId: mongoose.Types.ObjectId;
  let spaceId: mongoose.Types.ObjectId;
  const prevSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  before(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
    memory = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 } });
    await mongoose.connect(memory.getUri("parkly-payment-emails"));
  });

  after(async () => {
    process.env.RAZORPAY_WEBHOOK_SECRET = prevSecret;
    await mongoose.disconnect();
    await memory.stop();
  });

  beforeEach(async () => {
    await Promise.all([User.deleteMany({}), Booking.deleteMany({}), Payment.deleteMany({}), ParkingSpace.deleteMany({})]);
    driverId = new mongoose.Types.ObjectId();
    hostId = new mongoose.Types.ObjectId();
    await User.create({
      _id: driverId,
      name: "Pay Driver",
      email: "pay.driver@place2park.app",
      passwordHash: "x",
      role: "SEEKER",
      phone: "+919822200001",
    });
    await User.create({
      _id: hostId,
      name: "Pay Host",
      email: "pay.host@place2park.app",
      passwordHash: "x",
      role: "PROVIDER",
      phone: "+919822200002",
    });
    const space = await ParkingSpace.create({
      hostId,
      title: "Email pay space",
      address: "Hidden",
      area: "BKC",
      city: "Mumbai",
      location: { type: "Point", coordinates: [72.87, 19.06] },
      pricePerHour: 3500,
      status: "VERIFIED",
    });
    spaceId = space._id as mongoose.Types.ObjectId;
  });

  function mailCapture(posted: unknown[]) {
    return {
      cfg: resendCfg,
      isProd: true,
      fetch: async (_url: string, init: RequestInit) => {
        posted.push(JSON.parse(String(init.body)));
        return { ok: true, status: 200, json: async () => ({ id: `msg_${posted.length}` }) } as Response;
      },
    };
  }

  async function seedPending() {
    const start = new Date(Date.now() + 3 * 3600000);
    const booking = await Booking.create({
      code: `PK${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      userId: driverId,
      spaceId,
      hostId,
      start,
      end: new Date(start.getTime() + 2 * 3600000),
      durationMins: 120,
      status: "PENDING",
      expiresAt: new Date(Date.now() + 10 * 60_000),
      vehicleType: "CAR",
      accessCode: "999999",
      baseAmount: 7000,
      serviceFee: 350,
      totalAmount: 7350,
      platformFee: 1050,
      hostEarning: 5950,
    });
    const payment = await Payment.create({
      bookingId: booking._id,
      provider: "RAZORPAY",
      orderId: "order_email_1",
      amount: 7350,
      currency: "INR",
      status: "CREATED",
    });
    return { booking, payment };
  }

  it("emails Failed after a verified payment.failed webhook and ignores bad signatures", async () => {
    const { booking } = await seedPending();
    const posted: unknown[] = [];
    const mail = mailCapture(posted);
    const event = {
      event: "payment.failed",
      payload: { payment: { entity: { id: "pay_fail", order_id: "order_email_1", amount: 7350, currency: "INR" } } },
    };
    const raw = JSON.stringify(event);
    const badRes = {
      statusCode: 0,
      body: null as unknown,
      status(code: number) {
        this.statusCode = code;
        return this;
      },
      json(payload: unknown) {
        this.body = payload;
        return this;
      },
    };
    await webhook(
      {
        headers: { "x-razorpay-signature": "deadbeef" },
        rawBody: raw,
      } as never,
      badRes as never,
      { mail }
    );
    assert.equal(badRes.statusCode, 400);
    assert.equal(posted.length, 0);
    assert.equal(verifyWebhookSignature(raw, "deadbeef"), false);

    await failBookingPayment(String(booking._id), { mail });
    assert.equal(posted.length, 1);
    assert.match(JSON.stringify(posted), /payment-status-update/);
    assert.match(JSON.stringify(posted), /"PAYMENT_STATUS":"Failed"/);
    const payment = await Payment.findOne({ bookingId: booking._id });
    assert.equal(payment?.status, "FAILED");

    // Idempotent: second failure transition does not re-send.
    await failBookingPayment(String(booking._id), { mail });
    assert.equal(posted.length, 1);
  });

  it("does not claim refund success before refund.processed confirmation", async () => {
    const { booking } = await seedPending();
    await Payment.updateOne(
      { bookingId: booking._id },
      { $set: { status: "PAID", paymentId: "pay_rf", refundStatus: "PENDING", refundId: "rfnd_wait", refundAmount: 7350 } }
    );
    await Booking.updateOne({ _id: booking._id }, { $set: { status: "CANCELLED" } });
    const posted: unknown[] = [];
    const mail = mailCapture(posted);
    await applyRefundEvent({ event: "refund.failed", refundId: "rfnd_wait", paymentId: "pay_rf" }, { mail });
    assert.equal(posted.length, 1);
    assert.match(JSON.stringify(posted), /Refund failed/);
    assert.doesNotMatch(JSON.stringify(posted), /confirmed by the payment provider/);

    await Payment.updateOne({ bookingId: booking._id }, { $set: { refundStatus: "PENDING" } });
    await applyRefundEvent({ event: "refund.processed", refundId: "rfnd_wait", paymentId: "pay_rf" }, { mail });
    assert.equal(posted.length, 2);
    assert.match(JSON.stringify(posted[1]), /confirmed by the payment provider/);
    assert.equal(webhookSignature(JSON.stringify({ ok: true }), WEBHOOK_SECRET).length > 10, true);
  });
});
