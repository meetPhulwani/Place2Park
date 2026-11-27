import assert from "node:assert/strict";
import { after, before, beforeEach, describe, it } from "node:test";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { AdminAudit, Booking, HostPayout, ParkingSpace, Payment, User } from "../models/index.js";
import { ApiError } from "../middleware/error.js";
import { authenticate, authorize, hostOnly, signToken, type AuthedRequest } from "../middleware/auth.js";
import { getPayoutDetails, patchPayoutDetails } from "../controllers/payouts.controller.js";
import { env } from "../config/env.js";
import { computeQuote } from "../utils/pricing.js";
import {
  applyRouteTransferEvent,
  listAdminPayoutAudits,
  listAdminPayouts,
  listEligibleBookings,
  markHostPayoutPaid,
  revealAdminPayoutAccount,
  approveHostPayout,
  createHostPayoutDetails,
  failHostPayout,
  getHostPayoutDetails,
  listPayoutBeneficiaries,
  markHostPayoutProcessing,
  publicPayoutProfile,
  reconcileRefundedBooking,
  requestHostPayout,
  decryptAccountNumber,
  encryptAccountNumber,
  saveHostPayoutProfile,
  summarizeHostEarnings,
  syncEligibleHostPayout,
  updateHostPayoutDetails,
  verifyHostPayoutProfile,
} from "./payouts.js";

const prevJwt = env.JWT_SECRET;
let memory: MongoMemoryServer;
let hostId: string;
let adminId: string;
let driverId: string;
let spaceId: mongoose.Types.ObjectId;

function hoursAgo(hours: number) {
  return new Date(Date.now() - hours * 3600000);
}

async function seedBooking(opts: {
  status: "CONFIRMED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
  paymentStatus?: "CREATED" | "PAID" | "FAILED" | "REFUNDED";
  refundStatus?: "PENDING" | "PROCESSED" | "FAILED";
  refunded?: boolean;
  hostEarning?: number;
}) {
  const start = hoursAgo(48);
  const quote = computeQuote(3500, 120);
  const booking = await Booking.create({
    code: `PK-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    userId: driverId,
    spaceId,
    hostId,
    start,
    end: new Date(start.getTime() + 2 * 3600000),
    durationMins: 120,
    status: opts.status,
    vehicleType: "CAR",
    accessCode: "123456",
    baseAmount: quote.baseAmount,
    serviceFee: quote.serviceFee,
    totalAmount: quote.totalAmount,
    platformFee: quote.platformFee,
    hostEarning: opts.hostEarning ?? quote.hostEarning,
    refunded: opts.refunded ?? opts.paymentStatus === "REFUNDED",
  });
  await Payment.create({
    bookingId: booking._id,
    provider: "RAZORPAY",
    orderId: `order_${booking._id.toString().slice(-8)}`,
    paymentId: `pay_${booking._id.toString().slice(-8)}`,
    amount: quote.totalAmount,
    currency: "INR",
    status: opts.paymentStatus ?? "PAID",
    refundStatus: opts.refundStatus,
  });
  return booking;
}

const PAYOUT_INPUT = {
  accountHolder: "Priya Sharma",
  bankName: "HDFC Bank",
  ifsc: "hdfc0001234",
  accountNumber: "123456789012",
  confirmAccountNumber: "123456789012",
};

async function readyHost() {
  await saveHostPayoutProfile(hostId, PAYOUT_INPUT);
  await verifyHostPayoutProfile(adminId, hostId, true);
}

before(async () => {
  env.JWT_SECRET = prevJwt || "payout-test-secret-which-is-long-enough";
  memory = await MongoMemoryServer.create({ instance: { launchTimeout: 120000 } });
  await mongoose.connect(memory.getUri("parkly-payout-test"));
  const [host, admin, driver] = await User.create([
    { name: "Host User", email: "host-payout@parkly.test", role: "PROVIDER" },
    { name: "Admin User", email: "admin-payout@parkly.test", role: "ADMIN" },
    { name: "Driver User", email: "driver-payout@parkly.test", role: "SEEKER" },
  ]);
  hostId = String(host._id);
  adminId = String(admin._id);
  driverId = String(driver._id);
  const space = await ParkingSpace.create({
    hostId,
    title: "Payout test space",
    address: "Hidden",
    area: "BKC",
    city: "Mumbai",
    location: { type: "Point", coordinates: [72.87, 19.06] },
    pricePerHour: 3500,
    status: "VERIFIED",
  });
  spaceId = space._id as mongoose.Types.ObjectId;
});

after(async () => {
  env.JWT_SECRET = prevJwt;
  await mongoose.disconnect();
  await memory.stop();
});

beforeEach(async () => {
  await Booking.deleteMany({});
  await Payment.deleteMany({});
  await HostPayout.deleteMany({});
  await AdminAudit.deleteMany({});
  await User.updateMany(
    { _id: { $in: [hostId, driverId] } },
    { $unset: { payoutProfile: 1 } }
  );
});

describe("payout eligibility and commission", () => {
  it("does not treat a completed booking as paid out", async () => {
    const booking = await seedBooking({ status: "COMPLETED", paymentStatus: "PAID" });
    const summary = await summarizeHostEarnings(hostId);
    assert.equal(summary.calculatedCompleted, booking.hostEarning);
    assert.equal(summary.paidAmount, 0);
    assert.equal(summary.automaticTransfers, false);
    assert.equal(summary.eligibleAmount, 0);
    assert.equal(summary.eligibleCount, 0);
  });

  it("keeps completed earnings ineligible for payout until bank details are saved", async () => {
    const booking = await seedBooking({ status: "COMPLETED" });
    const before = await summarizeHostEarnings(hostId);
    assert.equal(before.eligibleAmount, 0);
    assert.equal(before.paidAmount, 0);
    await saveHostPayoutProfile(hostId, PAYOUT_INPUT);
    const after = await summarizeHostEarnings(hostId);
    assert.equal(after.eligibleAmount, booking.hostEarning);
    assert.equal(after.paidAmount, 0);
    await assert.rejects(
      () => requestHostPayout(hostId),
      (err: unknown) => err instanceof ApiError && err.status === 400 && err.message.includes("verify")
    );
  });

  it("uses computeQuote hostEarning (10% host commission) as the payout amount", async () => {
    const quote = computeQuote(3500, 120);
    assert.equal(quote.hostEarning, quote.baseAmount - quote.platformFee);
    const booking = await seedBooking({ status: "COMPLETED" });
    await readyHost();
    const payout = await requestHostPayout(hostId);
    assert.equal(payout.amount, quote.hostEarning);
    assert.equal(payout.amount, booking.hostEarning);
    assert.equal(payout.currency, "INR");
    assert.equal(payout.method, "MANUAL");
  });

  it("excludes upcoming, refunded, and in-flight-refund bookings from eligible balance", async () => {
    await seedBooking({ status: "CONFIRMED", paymentStatus: "PAID" });
    await seedBooking({ status: "COMPLETED", paymentStatus: "REFUNDED", refunded: true });
    await seedBooking({ status: "COMPLETED", paymentStatus: "PAID", refundStatus: "PENDING" });
    const eligible = await listEligibleBookings(hostId);
    assert.equal(eligible.length, 0);
  });
});

describe("host onboarding and request guards", () => {
  it("masks payout details and requires admin verification before a request", async () => {
    const profile = await saveHostPayoutProfile(hostId, PAYOUT_INPUT);
    assert.equal(profile.accountLast4, "9012");
    assert.equal(profile.verified, false);
    assert.equal(JSON.stringify(profile).includes("123456789012"), false);
    await seedBooking({ status: "COMPLETED" });
    await assert.rejects(() => requestHostPayout(hostId), (err: unknown) => err instanceof ApiError && err.status === 400);
    await verifyHostPayoutProfile(adminId, hostId, true);
    const summary = await summarizeHostEarnings(hostId);
    assert.equal(summary.payoutProfile.verified, true);
    assert.equal("accountNumber" in summary.payoutProfile, false);
    assert.equal("confirmAccountNumber" in summary.payoutProfile, false);
    assert.equal(summary.payoutProfile.bankName, "HDFC Bank");
    assert.equal(summary.payoutProfile.ifsc, "HDFC0001234");
  });

  it("public profile helper never echoes the full account number", () => {
    const view = publicPayoutProfile({
      accountHolder: "Priya",
      ifsc: "HDFC0001234",
      accountLast4: "9012",
      verified: true,
    });
    assert.equal(view.accountLast4, "9012");
    assert.equal(JSON.stringify(view).includes("123456789012"), false);
  });
});

describe("idempotency and concurrency", () => {
  it("reuses the same payout for a duplicate request of the same bookings", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const first = await requestHostPayout(hostId);
    const second = await requestHostPayout(hostId);
    assert.equal(first.id, second.id);
    assert.equal(await HostPayout.countDocuments({ hostId }), 1);
    assert.equal(await Booking.countDocuments({ payoutId: first.id }), 1);
  });

  it("lets only one concurrent request claim the same eligible bookings", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const results = await Promise.allSettled([requestHostPayout(hostId), requestHostPayout(hostId)]);
    const ok = results.filter((r) => r.status === "fulfilled") as PromiseFulfilledResult<{ id: string }>[];
    assert.ok(ok.length >= 1);
    const ids = new Set(ok.map((r) => r.value.id));
    assert.equal(ids.size, 1);
    assert.equal(await HostPayout.countDocuments({ hostId, status: "REQUESTED" }), 1);
  });
});

describe("admin approval, failure, and paid records", () => {
  it("does not mark PAID until an admin records a reference after approval", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    await assert.rejects(
      () => markHostPayoutPaid(adminId, requested.id, "NEFT123456"),
      (err: unknown) => err instanceof ApiError && err.status === 409
    );
    const approved = await approveHostPayout(adminId, requested.id);
    assert.equal(approved.status, "APPROVED");
    await assert.rejects(
      () => markHostPayoutPaid(adminId, requested.id, "abc"),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    const paid = await markHostPayoutPaid(adminId, requested.id, "NEFT987654321");
    assert.equal(paid.status, "PAID");
    assert.equal(paid.reference, "NEFT987654321");
    assert.ok(paid.paidAt);
    const reloaded = await HostPayout.findById(requested.id);
    assert.equal(reloaded?.status, "PAID");
    assert.equal(reloaded?.currency, "INR");
    assert.ok((reloaded?.events ?? []).some((e) => e.status === "PAID"));
  });

  it("releases bookings after a failed transfer so they can be requested again", async () => {
    await readyHost();
    const booking = await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    await failHostPayout(adminId, requested.id, "bank rejected");
    const fresh = await Booking.findById(booking._id);
    assert.equal(fresh?.payoutId, undefined);
    const again = await requestHostPayout(hostId);
    assert.equal(again.status, "REQUESTED");
    assert.notEqual(again.id, requested.id);
  });

  it("blocks non-admins from payout approval middleware", () => {
    let hostErr: unknown;
    authorize("ADMIN")({ userId: hostId, userRole: "HOST" } as AuthedRequest, {} as never, (err) => {
      hostErr = err;
    });
    assert.ok(hostErr instanceof ApiError && hostErr.status === 403);
  });
});

describe("refunds and reconciliation", () => {
  it("removes a refunded booking from an open payout and does not pay that amount", async () => {
    await readyHost();
    const booking = await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    await Booking.updateOne({ _id: booking._id }, { $set: { refunded: true } });
    await Payment.updateOne({ bookingId: booking._id }, { $set: { status: "REFUNDED", refundStatus: "PROCESSED" } });
    await reconcileRefundedBooking(booking._id);
    const payout = await HostPayout.findById(requested.id);
    assert.equal(payout?.status, "REJECTED");
    assert.equal(payout?.amount, 0);
    const eligible = await listEligibleBookings(hostId);
    assert.equal(eligible.length, 0);
  });

  it("keeps a paid payout linked if a later refund arrives, without creating a second payout", async () => {
    await readyHost();
    const booking = await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    await approveHostPayout(adminId, requested.id);
    await markHostPayoutPaid(adminId, requested.id, "NEFT11111111");
    await Booking.updateOne({ _id: booking._id }, { $set: { refunded: true } });
    await reconcileRefundedBooking(booking._id);
    const payout = await HostPayout.findById(requested.id);
    assert.equal(payout?.status, "PAID");
    assert.equal(await HostPayout.countDocuments({ hostId }), 1);
    assert.equal((await listEligibleBookings(hostId)).length, 0);
  });

  it("does not treat a refunded completed booking as payout-eligible", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED", paymentStatus: "REFUNDED", refunded: true, refundStatus: "PROCESSED" });
    assert.equal((await listEligibleBookings(hostId)).length, 0);
  });
});

describe("admin payout destination privacy", () => {
  it("lists payouts with last4 only and never the full account number", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    await requestHostPayout(hostId);
    const logs: string[] = [];
    const payouts = await listAdminPayouts(undefined, { log: (line) => logs.push(line) });
    assert.equal(payouts[0]?.destination.accountLast4, "9012");
    assert.equal("accountNumber" in (payouts[0]?.destination ?? {}), false);
    assert.equal(logs.some((line) => line.includes("123456789012")), false);
  });

  it("reveals the full account number only to an admin and stores a durable audit without the number", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    const revealed = await revealAdminPayoutAccount(adminId, requested.id);
    assert.equal(revealed.accountNumber, "123456789012");
    const audits = await listAdminPayoutAudits(adminId, requested.id);
    assert.equal(audits.length, 1);
    assert.equal(audits[0]?.action, "PAYOUT_ACCOUNT_REVEALED");
    assert.equal(audits[0]?.payoutId, requested.id);
    assert.equal(audits[0]?.actorId, adminId);
    assert.equal(audits[0]?.hostId, hostId);
    assert.equal(audits[0]?.accountLast4, "9012");
    assert.equal("accountNumber" in (audits[0] ?? {}), false);
    assert.equal(JSON.stringify(audits).includes("123456789012"), false);
    await assert.rejects(
      () => revealAdminPayoutAccount(hostId, requested.id),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
    await assert.rejects(
      () => listAdminPayoutAudits(hostId, requested.id),
      (err: unknown) => err instanceof ApiError && err.status === 403
    );
  });
});

describe("legacy empty-bookingIds payouts", () => {
  it("excludes PAID rows with empty bookingIds from host paid totals and history", async () => {
    const booking = await seedBooking({ status: "COMPLETED" });
    await HostPayout.create({
      hostId,
      bookingIds: [booking._id],
      amount: 5000,
      currency: "INR",
      status: "PAID",
      idempotencyKey: "manual:tracked",
    });
    await HostPayout.create({
      hostId,
      bookingIds: [],
      amount: 9999,
      currency: "INR",
      status: "PAID",
      idempotencyKey: "legacy:untracked:ghost",
    });
    const summary = await summarizeHostEarnings(hostId);
    assert.equal(summary.paidAmount, 5000);
    assert.equal(summary.paidCount, 1);
    assert.equal(summary.payouts.length, 1);
    assert.equal(summary.payouts[0]?.amount, 5000);
    const ghost = await HostPayout.findOne({ idempotencyKey: "legacy:untracked:ghost" });
    assert.equal(ghost?.status, "PAID");
    assert.equal(ghost?.amount, 9999);
    assert.equal((ghost?.bookingIds ?? []).length, 0);
    const admin = await listAdminPayouts();
    assert.equal(admin.some((row) => row.amount === 9999 && row.status === "PAID"), true);
  });
});

describe("route transfer ignore leftover", () => {
  it("ignores Route transfer webhooks that do not match a stored transferId", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    await applyRouteTransferEvent({ event: "transfer.processed", transferId: "trf_unknown" });
    const payout = await HostPayout.findById(requested.id);
    assert.equal(payout?.status, "REQUESTED");
    assert.equal(payout?.transferId, undefined);
  });
});

describe("payout encryption key separation", () => {
  const previous = env.PAYOUT_ENCRYPTION_KEY;

  after(() => {
    env.PAYOUT_ENCRYPTION_KEY = previous;
  });

  it("still decrypts rows written with the legacy key after a dedicated key is set", () => {
    env.PAYOUT_ENCRYPTION_KEY = "";
    const legacy = encryptAccountNumber("123456789012");
    env.PAYOUT_ENCRYPTION_KEY = "dedicated-payout-key-at-least-32";
    assert.equal(decryptAccountNumber(legacy), "123456789012");
    const current = encryptAccountNumber("123456789012");
    assert.notEqual(current, legacy);
    env.PAYOUT_ENCRYPTION_KEY = "";
    assert.throws(() => decryptAccountNumber(current));
  });
});

describe("payout beneficiary details", () => {
  it("rejects invalid IFSC, account numbers, and confirmation mismatches", async () => {
    await assert.rejects(
      () => saveHostPayoutProfile(hostId, { ...PAYOUT_INPUT, ifsc: "HDFC1234567" }),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    await assert.rejects(
      () => saveHostPayoutProfile(hostId, { ...PAYOUT_INPUT, accountNumber: "1234", confirmAccountNumber: "1234" }),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    await assert.rejects(
      () => saveHostPayoutProfile(hostId, { ...PAYOUT_INPUT, confirmAccountNumber: "123456789013" }),
      (err: unknown) => err instanceof ApiError && err.message === "Account numbers do not match."
    );
    assert.equal(await User.countDocuments({ "payoutProfile.accountLast4": "9012" }), 0);
  });

  it("encrypts the account number and returns only the mask", async () => {
    const profile = await createHostPayoutDetails(hostId, PAYOUT_INPUT);
    assert.equal(profile.configured, true);
    assert.equal(profile.accountLast4, "9012");
    assert.equal(JSON.stringify(profile).includes("123456789012"), false);
    const stored = await User.findById(hostId).select("+payoutProfile.accountNumberEnc");
    const enc = stored?.payoutProfile?.accountNumberEnc ?? "";
    assert.equal(enc.includes("123456789012"), false);
    assert.equal(decryptAccountNumber(enc), "123456789012");
    const audits = await AdminAudit.find({ action: "PAYOUT_DETAILS_SAVED", hostId });
    assert.equal(audits.length, 1);
    assert.equal(audits[0]?.accountLast4, "9012");
    assert.equal(JSON.stringify(audits).includes("123456789012"), false);
  });

  it("requires the current password before changing saved details", async () => {
    await createHostPayoutDetails(hostId, PAYOUT_INPUT);
    await assert.rejects(
      () => updateHostPayoutDetails(hostId, { ...PAYOUT_INPUT, bankName: "State Bank" }),
      (err: unknown) => err instanceof ApiError && err.status === 400
    );
    await User.updateOne({ _id: hostId }, { $set: { passwordHash: await bcrypt.hash("Host1!ok", 10) } });
    await assert.rejects(
      () => updateHostPayoutDetails(hostId, { ...PAYOUT_INPUT, bankName: "State Bank", currentPassword: "wrong-password" }),
      (err: unknown) => err instanceof ApiError && err.status === 401
    );
    const updated = await updateHostPayoutDetails(hostId, {
      ...PAYOUT_INPUT,
      bankName: "State Bank",
      currentPassword: "Host1!ok",
    });
    assert.equal(updated.bankName, "State Bank");
    assert.equal(updated.accountLast4, "9012");
    const kept = await updateHostPayoutDetails(hostId, {
      accountHolder: PAYOUT_INPUT.accountHolder,
      bankName: "Example Bank",
      ifsc: PAYOUT_INPUT.ifsc,
      currentPassword: "Host1!ok",
    });
    assert.equal(kept.accountLast4, "9012");
    assert.equal(JSON.stringify(kept).includes("123456789012"), false);
    const stored = await User.findById(hostId).select("+payoutProfile.accountNumberEnc");
    assert.equal(decryptAccountNumber(stored?.payoutProfile?.accountNumberEnc ?? ""), "123456789012");
    await assert.rejects(
      () => createHostPayoutDetails(hostId, PAYOUT_INPUT),
      (err: unknown) => err instanceof ApiError && err.status === 409
    );
  });

  it("keeps an existing payout record when bank details change", async () => {
    await User.updateOne({ _id: hostId }, { $set: { passwordHash: await bcrypt.hash("Host1!ok", 10) } });
    await readyHost();
    await seedBooking({ status: "COMPLETED", paymentStatus: "PAID" });
    const payout = await requestHostPayout(hostId);
    assert.equal(payout.accountLast4, "9012");
    const updated = await updateHostPayoutDetails(hostId, {
      ...PAYOUT_INPUT,
      accountNumber: "987654321098",
      confirmAccountNumber: "987654321098",
      currentPassword: "Host1!ok",
    });
    assert.equal(updated.accountLast4, "1098");
    assert.equal(JSON.stringify(updated).includes("987654321098"), false);
    const stored = await HostPayout.findById(payout.id);
    assert.equal(stored?.accountLast4, "9012");
    assert.equal(stored?.bankName, "HDFC Bank");
    assert.equal(JSON.stringify(stored).includes("987654321098"), false);
  });

  it("does not let one user edit another user's bank details", async () => {
    await createHostPayoutDetails(hostId, PAYOUT_INPUT);
    const other = await User.create({
      name: "Intruder",
      email: `intruder-${Date.now()}@parkly.test`,
      role: "PROVIDER",
      passwordHash: await bcrypt.hash("Host1!ok", 10),
    });
    await assert.rejects(
      () => patchPayoutDetails(
        {
          userId: String(other._id),
          body: { ...PAYOUT_INPUT, hostId, userId: hostId, bankName: "Stolen Bank", currentPassword: "Host1!ok" },
        } as AuthedRequest,
        { json() { return undefined; }, status() { return this; } } as never
      ),
      (err: unknown) => err instanceof ApiError && err.status === 404
    );
    const hostView = await getHostPayoutDetails(hostId);
    assert.equal(hostView.bankName, "HDFC Bank");
    assert.equal(hostView.accountLast4, "9012");
    assert.equal(JSON.stringify(hostView).includes("123456789012"), false);
    await User.deleteOne({ _id: other._id });
  });

  it("does not return another host's payout details", async () => {
    await createHostPayoutDetails(hostId, PAYOUT_INPUT);
    const other = await User.create({ name: "Other Host", email: `other-${Date.now()}@parkly.test`, role: "PROVIDER" });
    const otherView = await getHostPayoutDetails(String(other._id));
    assert.equal(otherView.configured, false);
    assert.equal(JSON.stringify(otherView).includes("123456789012"), false);
    let payload: { data?: { payoutDetails?: { configured?: boolean } } } | undefined;
    await getPayoutDetails(
      { userId: String(other._id), body: { hostId } } as AuthedRequest,
      { json(body: unknown) { payload = body as typeof payload; } } as never
    );
    assert.equal(payload?.data?.payoutDetails?.configured, false);
    const listed = await listPayoutBeneficiaries();
    assert.equal(listed.some((row) => row.hostId === hostId && row.accountLast4 === "9012"), true);
    assert.equal(JSON.stringify(listed).includes("123456789012"), false);
    await User.deleteOne({ _id: other._id });
  });

  it("blocks drivers and anonymous users from payout details", async () => {
    await new Promise<void>((resolve, reject) => {
      authenticate({ headers: {} } as AuthedRequest, {} as never, (err) => {
        try {
          assert.ok(err instanceof ApiError && err.status === 401);
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
    const seekerReq = { headers: { authorization: `Bearer ${signToken(driverId)}` }, userRole: "SEEKER" } as AuthedRequest;
    await new Promise<void>((resolve, reject) => {
      hostOnly(seekerReq, {} as never, (err) => {
        try {
          assert.ok(err instanceof ApiError && err.status === 403);
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
    const providerReq = { userRole: "PROVIDER" } as AuthedRequest;
    await new Promise<void>((resolve, reject) => {
      hostOnly(providerReq, {} as never, (err) => (err ? reject(err) : resolve()));
    });
    const legacyHostReq = { userRole: "HOST" } as AuthedRequest;
    await new Promise<void>((resolve, reject) => {
      hostOnly(legacyHostReq, {} as never, (err) => (err ? reject(err) : resolve()));
    });
    const bothReq = { userRole: "BOTH" } as AuthedRequest;
    await new Promise<void>((resolve, reject) => {
      hostOnly(bothReq, {} as never, (err) => {
        try {
          assert.ok(err instanceof ApiError && err.status === 403);
          resolve();
        } catch (error) {
          reject(error);
        }
      });
    });
  });
});

describe("manual payout recording", () => {
  it("creates one eligible payout and does not duplicate it", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const first = await syncEligibleHostPayout(hostId);
    const second = await syncEligibleHostPayout(hostId);
    assert.ok(first);
    assert.equal(second?.id, first?.id);
    assert.equal(await HostPayout.countDocuments({ hostId }), 1);
    await seedBooking({ status: "CANCELLED", paymentStatus: "PAID" });
    const afterCancel = await syncEligibleHostPayout(hostId);
    assert.equal(afterCancel?.id, first?.id);
    assert.equal(await Booking.countDocuments({ payoutId: first?.id }), 1);
  });

  it("folds a later completed booking into the open payout", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const first = await requestHostPayout(hostId);
    await seedBooking({ status: "COMPLETED" });
    const second = await requestHostPayout(hostId);
    assert.equal(second.id, first.id);
    assert.equal(await HostPayout.countDocuments({ hostId }), 1);
    assert.equal(await Booking.countDocuments({ payoutId: first.id }), 2);
    assert.equal(second.amount, first.amount * 2);
  });

  it("records a UTR once and keeps the original reference on a second mark", async () => {
    await readyHost();
    await seedBooking({ status: "COMPLETED" });
    const requested = await requestHostPayout(hostId);
    const processing = await markHostPayoutProcessing(adminId, requested.id);
    assert.equal(processing.status, "PROCESSING");
    const again = await markHostPayoutProcessing(adminId, requested.id);
    assert.equal(again.id, processing.id);
    assert.equal(await HostPayout.countDocuments({ hostId, status: "PROCESSING" }), 1);
    const paid = await markHostPayoutPaid(adminId, requested.id, "UTR123456789", "2026-11-01");
    assert.equal(paid.status, "PAID");
    assert.equal(paid.reference, "UTR123456789");
    assert.equal(String(paid.actedById), adminId);
    const duplicate = await markHostPayoutPaid(adminId, requested.id, "UTR000000000", "2026-11-02");
    assert.equal(duplicate.reference, "UTR123456789");
    assert.equal(await HostPayout.countDocuments({ hostId, status: "PAID" }), 1);
  });
});
