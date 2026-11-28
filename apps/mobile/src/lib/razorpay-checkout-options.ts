import type { PaymentOrder } from "./payments";

export type CheckoutPrefill = {
  name: string;
  email: string;
  contact: string;
};

/**
 * Builds Razorpay Standard Checkout options from the server order.
 * Does not force UPI/QR/intent — Checkout shows methods enabled on the Razorpay account.
 */
export function buildCheckoutOptions(order: PaymentOrder, prefill: CheckoutPrefill): Record<string, unknown> {
  return {
    key: order.keyId,
    amount: order.amount,
    currency: order.currency,
    name: "Place2Park",
    description: order.bookingCode ? `Booking ${order.bookingCode}` : "Parking booking",
    order_id: order.orderId,
    prefill,
    theme: { color: "#1554B5" },
  };
}
