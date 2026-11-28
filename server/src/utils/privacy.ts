/** Exact address / access code are only for confirmed (or later) bookings. */
export function revealBookingSecrets(status: string) {
  return ["CONFIRMED", "ACTIVE", "COMPLETED"].includes(status);
}

export function redactBooking<T extends Record<string, unknown>>(booking: T): T {
  if (!revealBookingSecrets(String(booking.status ?? ""))) {
    (booking as Record<string, unknown>).accessCode = "";
  }
  return booking;
}

/**
 * Seeker-facing booking money. Host commission (`platformFee`) and host earnings
 * stay in the database for settlement but are not shown to seekers.
 */
export function seekerBookingMoney<T extends Record<string, unknown>>(booking: T): T {
  const view = { ...booking } as Record<string, unknown>;
  delete view.hostEarning;
  delete view.platformFee;
  if (typeof view.gstAmount !== "number" || !Number.isFinite(view.gstAmount)) {
    view.gstAmount = 0;
  }
  return view as T;
}

const PAYMENT_GATEWAY_FIELDS = [
  "orderId",
  "paymentId",
  "refundId",
  "signature",
  "refundInFlight",
  "capturedAmount",
  "capturedCurrency",
  "reconciliationReason",
  "reconciliationStatus",
] as const;

/** Driver history keeps the booking reference, amount, and refund state. Gateway ids stay in the database. */
export function publicPaymentHistory(payment: Record<string, unknown>) {
  const view: Record<string, unknown> = { ...payment };
  for (const field of PAYMENT_GATEWAY_FIELDS) delete view[field];
  return view;
}

/**
 * Gateway secrets stay redacted for both parties.
 * The payer still gets a receipt paymentId (not orderId/signature); hosts do not.
 */
export function publicPaymentView(payment: Record<string, unknown> | null | undefined, viewerPaid: boolean) {
  if (!payment) return null;
  const view = publicPaymentHistory(payment);
  if (!viewerPaid) {
    delete view.method;
  } else if (typeof payment.paymentId === "string" && payment.paymentId) {
    view.paymentId = payment.paymentId;
  }
  return view;
}
