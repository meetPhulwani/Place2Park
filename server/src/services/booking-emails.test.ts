import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { Booking, User } from "../models/index.js";
import { sendPaidBookingEmails } from "./booking-emails.js";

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
    await Promise.all([User.deleteMany({}), Booking.deleteMany({})]);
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
      cfg: {
        SMTP_HOST: "",
        SMTP_PORT: 0,
        SMTP_USER: "",
        SMTP_PASS: "",
        RESEND_API_KEY: "re_test_secret_should_never_appear",
        EMAIL_FROM: "Place2Park <hello@place2park.app>",
      },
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
        cfg: {
          SMTP_HOST: "",
          SMTP_PORT: 0,
          SMTP_USER: "",
          SMTP_PASS: "",
          RESEND_API_KEY: "",
          EMAIL_FROM: "Place2Park <hello@place2park.app>",
        },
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
