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

/** Neither party receives Razorpay ids. The other party also does not see the payment method. */
export function publicPaymentView(payment: Record<string, unknown> | null | undefined, viewerPaid: boolean) {
  if (!payment) return null;
  const view = publicPaymentHistory(payment);
  if (!viewerPaid) delete view.method;
  return view;
}
