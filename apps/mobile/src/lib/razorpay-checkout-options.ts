import type { PaymentOrder } from "./payments";
import type { RazorpayUpiAppCode } from "./upi-apps";

export type CheckoutPaymentMode = "upi_app" | "upi_qr";

export type CheckoutPrefill = {
  name: string;
  email: string;
  contact: string;
};

/**
 * Builds Razorpay Standard Checkout options.
 * Amount/order always come from the server order — never invent QR/UPI URLs.
 */
export function buildCheckoutOptions(
  order: PaymentOrder,
  prefill: CheckoutPrefill,
  mode: CheckoutPaymentMode,
  upiApps: RazorpayUpiAppCode[] = []
): Record<string, unknown> {
  const base = {
    key: order.keyId,
    amount: order.amount,
    currency: order.currency,
    name: "Place2Park",
    description: order.bookingCode ? `Booking ${order.bookingCode}` : "Parking booking",
    order_id: order.orderId,
    prefill,
    theme: { color: "#1554B5" },
  };

  if (mode === "upi_qr") {
    return {
      ...base,
      config: {
        display: {
          blocks: {
            upi: {
              name: "Pay using QR code",
              instruments: [{ method: "upi", flows: ["qr"] }],
            },
          },
          sequence: ["block.upi"],
          preferences: { show_default_blocks: false },
          hide: [{ method: "upi", flows: ["collect"] }],
        },
      },
    };
  }

  const apps = upiApps.length > 0 ? upiApps : (["google_pay", "phonepe", "paytm"] as RazorpayUpiAppCode[]);
  return {
    ...base,
    config: {
      display: {
        blocks: {
          upi: {
            name: "Pay using UPI app",
            instruments: [{ method: "upi", flows: ["intent"], apps }],
          },
        },
        sequence: ["block.upi"],
        preferences: { show_default_blocks: false },
        hide: [{ method: "upi", flows: ["collect"] }],
      },
    },
  };
}

export const QR_POLL_INTERVAL_MS = 3000;
export const QR_POLL_MAX_ATTEMPTS = 40;
