import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCheckoutOptions } from "./razorpay-checkout-options.js";

const order = {
  orderId: "order_abc123XYZ",
  amount: 10500,
  currency: "INR",
  keyId: "rzp_test_publicKey1",
  bookingId: "507f1f77bcf86cd799439011",
  bookingCode: "P2P9",
};

const prefill = { name: "Test Driver", email: "driver@example.com", contact: "+919876543210" };

describe("razorpay checkout options", () => {
  it("builds standard Checkout options from the server order without forcing UPI or QR", () => {
    const options = buildCheckoutOptions(order, prefill);
    assert.equal(options.key, "rzp_test_publicKey1");
    assert.equal(options.amount, 10500);
    assert.equal(options.currency, "INR");
    assert.equal(options.order_id, "order_abc123XYZ");
    assert.equal(options.name, "Place2Park");
    assert.equal(options.description, "Booking P2P9");
    assert.deepEqual(options.prefill, prefill);
    assert.equal(options.config, undefined);
    assert.equal("method" in options, false);
  });
});
