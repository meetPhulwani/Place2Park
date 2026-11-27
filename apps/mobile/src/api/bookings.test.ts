import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ApiRequestError, type ApiClient } from "./client";
import { cancelBooking, createBooking, fetchBooking, listBookings } from "./bookings";

function client(handler: (path: string, body: unknown) => unknown | Promise<unknown>): ApiClient {
  return {
    async request(path, options) {
      return handler(path, options?.body) as never;
    },
  };
}

describe("booking API", () => {
  it("creates a hold with the server fields and drops payment credentials", async () => {
    let body: unknown;
    const api = client((path, payload) => {
      assert.equal(path, "/bookings");
      body = payload;
      return {
        bookingId: "b1",
        bookingCode: "P2P1",
        status: "PENDING",
        paymentStatus: "PAYMENT_PENDING",
        parkingFee: 4000,
        platformFee: 200,
        total: 4200,
        hostCommission: 400,
        hostEarning: 3600,
        order: { keyId: "rzp_test_secret" },
      };
    });
    const created = await createBooking(api, {
      spaceId: "space-1",
      start: "2026-11-20T05:00:00.000Z",
      durationMins: 60,
      vehicleType: "CAR",
      vehiclePlate: "MH01AB1234",
    });
    assert.deepEqual(body, {
      spaceId: "space-1",
      start: "2026-11-20T05:00:00.000Z",
      durationMins: 60,
      vehicleType: "CAR",
      vehiclePlate: "MH01AB1234",
    });
    assert.equal(created.paymentStatus, "PAYMENT_PENDING");
    assert.equal(JSON.stringify(created).includes("rzp_test_secret"), false);
  });

  it("surfaces a concurrent conflict and an unauthorized request", async () => {
    const conflict = client(() => {
      throw new ApiRequestError("Parking is already booked for this time.", 409);
    });
    await assert.rejects(
      () => createBooking(conflict, { spaceId: "s", start: "2026-11-20T05:00:00.000Z", durationMins: 60, vehicleType: "CAR", vehiclePlate: "MH01AB1234" }),
      (err: unknown) => err instanceof ApiRequestError && err.status === 409
    );
    const denied = client(() => {
      throw new ApiRequestError("Your session has expired. Please log in again.", 401);
    });
    await assert.rejects(() => listBookings(denied, "upcoming", 1), (err: unknown) => err instanceof ApiRequestError && err.status === 401);
    const offline = client(() => {
      throw new ApiRequestError("Can't reach the server. Check your connection.", null);
    });
    await assert.rejects(() => fetchBooking(offline, "b1"), (err: unknown) => err instanceof ApiRequestError && err.status === null);
  });

  it("cancels through the existing route and reads the refund the server reports", async () => {
    const api = client((path) => {
      assert.equal(path, "/bookings/b1/cancel");
      return { refunded: false, refundStatus: null };
    });
    const result = await cancelBooking(api, "b1");
    assert.deepEqual(result, { refunded: false, refundStatus: null });
  });
});
