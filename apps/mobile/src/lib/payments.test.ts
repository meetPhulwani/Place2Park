import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parsePaymentOrder, parsePaymentVerification, verificationMessage, verificationOutcome } from "./payments.js";

describe("payment orders", () => {
  it("accepts a server order and rejects a client-shaped success payload", () => {
    const order = parsePaymentOrder({
      orderId: "order_abc123",
      keyId: "rzp_test_public",
      amount: 10500,
      currency: "INR",
      bookingCode: "P2P1",
    }, "507f1f77bcf86cd799439011");
    assert.equal(order?.amount, 10500);
    assert.equal(parsePaymentOrder({ success: true, paid: true }, "507f1f77bcf86cd799439011"), null);
    assert.equal(parsePaymentOrder({ orderId: "order_x", keyId: "secret", amount: 10.5 }, "507f1f77bcf86cd799439011"), null);
  });
});

describe("payment verification", () => {
  it("does not treat an expired-hold refund as a confirmed booking", () => {
    const refunded = parsePaymentVerification({ bookingId: "1", refunded: true, refundStatus: "PENDING", alreadyPaid: false });
    assert.ok(refunded);
    assert.equal(verificationOutcome(refunded), "refunded");
    assert.match(verificationMessage("refunded"), /could not be confirmed/);
    const paid = parsePaymentVerification({ bookingId: "1", refunded: false, refundStatus: null, alreadyPaid: false });
    assert.equal(paid && verificationOutcome(paid), "confirmed");
  });

  it("shows PayButton success only after verifyPayment and navigates once to booking details", () => {
    const source = readFileSync(new URL("../components/payment/pay-button.tsx", import.meta.url), "utf8");
    assert.match(source, /verifyPayment/);
    assert.match(source, /setShowSuccessScreen\(true\)/);
    assert.match(source, /SUCCESS_AUTO_NAV_MS = 3000/);
    assert.match(source, /navigated\.current/);
    assert.match(source, /clearTimeout\(timer\)/);
    assert.match(source, /pathname: "\/\(app\)\/booking\/\[id\]"/);
    assert.match(source, /label="Done"/);
    assert.match(source, /label="Try again"/);
    assert.match(source, /outcome === "refunded"/);
    const successAssign = source.indexOf("setShowSuccessScreen(true)");
    const verifyCall = source.indexOf("verifyPayment(");
    assert.ok(verifyCall >= 0 && successAssign > verifyCall, "success UI must open only after verifyPayment");
  });
});
