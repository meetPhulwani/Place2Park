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
    assert.match(source, /kind: "success"/);
    assert.match(source, /kind: "pending"/);
    assert.match(source, /SUCCESS_AUTO_NAV_MS = 3000/);
    assert.match(source, /navigated\.current/);
    assert.match(source, /clearTimeout\(timer\)/);
    assert.match(source, /pathname: "\/\(app\)\/booking\/\[id\]"/);
    assert.match(source, /outcome === "refunded"/);
    assert.match(source, /renewOrder: true|startCheckout\(true\)/);
    const successAssign = source.indexOf('kind: "success"');
    const verifyCall = source.indexOf("verifyPayment(");
    const pendingAssign = source.indexOf('kind: "pending"');
    assert.ok(verifyCall >= 0 && successAssign > verifyCall, "success UI must open only after verifyPayment");
    assert.ok(pendingAssign >= 0 && pendingAssign < successAssign, "pending UI must appear before verified success");
  });

  it("keeps dedicated success and failure result screens with a black Done action", () => {
    const pay = readFileSync(new URL("../components/payment/pay-button.tsx", import.meta.url), "utf8");
    const result = readFileSync(new URL("../components/payment/payment-result-screen.tsx", import.meta.url), "utf8");
    assert.match(result, /Payment Successful/);
    assert.match(result, /Payment Failed/);
    assert.match(result, /Payment Processing/);
    assert.match(result, /Payment Cancelled/);
    assert.match(result, /accessibilityLabel="Done"/);
    assert.match(result, /backgroundColor: colors\.black/);
    assert.match(result, /Retry Payment/);
    assert.match(pay, /kind: "failed"/);
    assert.match(pay, /kind: "cancelled"/);
    assert.match(pay, /result\?\.kind !== "success"/);
    assert.match(pay, /result\.kind === "failed"/);
    assert.doesNotMatch(pay, /setShowSuccessScreen\(true\)/);
  });
});
