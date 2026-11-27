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
  it("builds a QR-only UPI config from the server order amount", () => {
    const options = buildCheckoutOptions(order, prefill, "upi_qr");
    assert.equal(options.amount, 10500);
    assert.equal(options.order_id, "order_abc123XYZ");
    const display = (options.config as { display: { blocks: { upi: { instruments: { flows: string[] }[] } } } }).display;
    assert.deepEqual(display.blocks.upi.instruments[0]?.flows, ["qr"]);
  });

  it("builds an intent UPI config with preferred apps and hides collect", () => {
    const options = buildCheckoutOptions(order, prefill, "upi_app", ["google_pay", "phonepe"]);
    const display = (
      options.config as {
        display: {
          blocks: { upi: { instruments: { apps: string[]; flows: string[] }[] } };
          hide: { method: string; flows: string[] }[];
        };
      }
    ).display;
    assert.deepEqual(display.blocks.upi.instruments[0]?.apps, ["google_pay", "phonepe"]);
    assert.deepEqual(display.blocks.upi.instruments[0]?.flows, ["intent"]);
    assert.deepEqual(display.hide[0]?.flows, ["collect"]);
  });
});
