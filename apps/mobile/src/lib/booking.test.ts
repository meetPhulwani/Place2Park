import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  accessCodeForDisplay,
  bookingSelectionIssue,
  canCancelBooking,
  displayedBreakdown,
  durationChoices,
  holdExpired,
  parseBookingDetail,
  parseBookingPage,
  parseCreatedBooking,
  parseQuote,
  quoteMatchesSelection,
  refundResultMessage,
  startFrom,
} from "./booking";

const now = new Date(2026, 10, 20, 9, 0, 0, 0);

describe("booking selection", () => {
  it("rejects a past start, an end that is not after the start, and durations outside the listing", () => {
    const start = startFrom("2026-11-20", "08:00");
    assert.equal(
      bookingSelectionIssue({
        start,
        durationMins: 60,
        minDurationMins: 60,
        maxDurationMins: 180,
        vehicleType: "CAR",
        allowedVehicles: ["CAR"],
        plate: "MH01AB1234",
        now,
      }),
      "The start time is in the past."
    );
    assert.equal(durationChoices(120, 180).includes(60), false);
    assert.equal(
      bookingSelectionIssue({
        start: startFrom("2026-11-20", "10:00"),
        durationMins: 60,
        minDurationMins: 120,
        maxDurationMins: 180,
        vehicleType: "CAR",
        allowedVehicles: ["CAR"],
        plate: "MH01AB1234",
        now,
      }),
      "This space requires a longer minimum booking."
    );
    assert.equal(startFrom("2026-11-31", "10:00"), null);
  });

  it("rejects an incompatible vehicle and accepts a matching one", () => {
    const start = startFrom("2026-11-20", "10:00");
    assert.match(
      bookingSelectionIssue({
        start,
        durationMins: 60,
        minDurationMins: 60,
        maxDurationMins: 240,
        vehicleType: "BIKE",
        allowedVehicles: ["CAR"],
        plate: "MH01AB1234",
        now,
      }) ?? "",
      /doesn't accept that vehicle/
    );
    assert.equal(
      bookingSelectionIssue({
        start,
        durationMins: 60,
        minDurationMins: 60,
        maxDurationMins: 240,
        vehicleType: "CAR",
        allowedVehicles: ["CAR"],
        plate: "MH01AB1234",
        now,
      }),
      null
    );
  });
});

describe("availability and holds", () => {
  it("keeps a conflict quote unusable and ignores a quote for a different time", () => {
    const start = startFrom("2026-11-20", "10:00");
    const quote = parseQuote(
      {
        available: false,
        error: "CONFLICT",
        message: "Parking is already booked for this time.",
        quote: { parkingFee: 4000, platformFee: 200, gstAmount: 36, total: 4236, durationMins: 60 },
      },
      start?.toISOString() ?? ""
    );
    assert.equal(quote?.available, false);
    assert.equal(quote?.error, "CONFLICT");
    assert.equal(quoteMatchesSelection(quote, start, 60), true);
    assert.equal(quoteMatchesSelection(quote, start, 120), false);
  });

  it("treats a pending hold as expired only after its deadline", () => {
    assert.equal(holdExpired("PENDING", new Date(now.getTime() + 60_000).toISOString(), now), false);
    assert.equal(holdExpired("PENDING", new Date(now.getTime() - 1000).toISOString(), now), true);
    assert.equal(holdExpired("EXPIRED", null, now), true);
    assert.equal(holdExpired("CONFIRMED", null, now), false);
  });
});

describe("price and booking records", () => {
  it("shows the server breakdown instead of a client estimate", () => {
    const quote = parseQuote(
      {
        available: true,
        message: null,
        quote: { parkingFee: 10000, platformFee: 500, gstAmount: 90, total: 10590, durationMins: 60 },
      },
      "2026-11-20T04:30:00.000Z"
    );
    assert.ok(quote);
    const shown = displayedBreakdown(quote!, 1);
    assert.equal(shown.parkingFee, 10000);
    assert.equal(shown.driverFee, 500);
    assert.equal(shown.gstAmount, 90);
    assert.equal(shown.total, 10590);
    assert.equal("hostCommission" in shown, false);
    assert.equal("hostEarning" in shown, false);
    assert.notEqual(shown.total, 1);
  });

  it("reads a created hold without keeping a payment order", () => {
    const created = parseCreatedBooking({
      bookingId: "b1",
      bookingCode: "P2P1",
      status: "PENDING",
      paymentStatus: "PAYMENT_PENDING",
      parkingFee: 4000,
      platformFee: 200,
      gstAmount: 36,
      total: 4236,
      order: { provider: "RAZORPAY", keyId: "rzp_live_secret", orderId: "order_secret" },
    });
    assert.equal(created?.status, "PENDING");
    assert.equal(JSON.stringify(created).includes("rzp_live_secret"), false);
    assert.equal(JSON.stringify(created).includes("order_secret"), false);
  });

  it("groups history and hides the access code until the booking is confirmed", () => {
    const page = parseBookingPage({
      page: 2,
      hasMore: true,
      total: 12,
      bookings: [
        bookingRow("COMPLETED"),
        { ...bookingRow("PENDING"), status: "NOT_A_STATUS" },
      ],
    });
    assert.equal(page.bookings.length, 1);
    assert.equal(page.hasMore, true);
    const hidden = parseBookingDetail({
      revealExactLocation: false,
      booking: { ...bookingRow("PENDING"), accessCode: "9999", address: "Secret", spaceId: { id: "s1", title: "Bay", address: "Secret", accessInstructions: "Gate 9" } },
      payment: { status: "CREATED", orderId: "order_secret", signature: "sig" },
    });
    assert.equal(hidden?.accessCode, "");
    assert.equal(hidden?.address, "");
    assert.equal(hidden?.instructions, "");
    assert.equal(hidden?.paymentStatus, "CREATED");
    assert.equal(JSON.stringify(hidden).includes("order_secret"), false);
  });
});

describe("cancellation", () => {
  it("allows pending and future confirmed bookings and reports only the server refund", () => {
    assert.equal(canCancelBooking("PENDING", now.toISOString(), now), true);
    assert.equal(canCancelBooking("CONFIRMED", new Date(now.getTime() + 3_600_000).toISOString(), now), true);
    assert.equal(canCancelBooking("CONFIRMED", new Date(now.getTime() - 1000).toISOString(), now), false);
    assert.equal(canCancelBooking("ACTIVE", now.toISOString(), now), false);
    assert.equal(refundResultMessage(false, null), "The server did not report a refund.");
    assert.match(refundResultMessage(true, "PENDING"), /pending/);
    assert.equal(accessCodeForDisplay("PENDING", "1234"), "");
    assert.equal(accessCodeForDisplay("CONFIRMED", "1234"), "1234");
  });
});

function bookingRow(status: string) {
  return {
    id: "b1",
    code: "P2P1",
    status,
    start: "2026-11-20T05:00:00.000Z",
    end: "2026-11-20T06:00:00.000Z",
    durationMins: 60,
    vehicleType: "CAR",
    vehiclePlate: "MH01AB1234",
    baseAmount: 4000,
    serviceFee: 200,
    gstAmount: 36,
    totalAmount: 4236,
    spaceId: { id: "s1", title: "Bay", area: "Bandra", city: "Mumbai", images: [{ url: "https://cdn.example/a.jpg" }] },
  };
}
