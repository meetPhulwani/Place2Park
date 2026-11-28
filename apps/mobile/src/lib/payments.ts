export interface PaymentOrder {
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  bookingId: string;
  bookingCode: string;
}

export interface PaymentVerification {
  bookingId: string;
  alreadyPaid: boolean;
  refunded: boolean;
  refundStatus: string | null;
}

export interface PaymentRecord {
  id: string;
  status: string;
  amount: number;
  currency: string;
  bookingCode: string;
  spaceTitle: string;
  refundStatus: string | null;
  receiptEligible: boolean;
  bookingStatus: string;
  parkingFee: number;
  serviceFee: number;
  gstAmount: number;
  totalAmount: number;
  start: string;
}

export type CheckoutVerification = "confirmed" | "already_paid" | "refunded";

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

export function parsePaymentOrder(value: unknown, bookingId: string): PaymentOrder | null {
  const row = record(value);
  if (!row) return null;
  const orderId = text(row.orderId);
  const keyId = text(row.keyId);
  const amount = row.amount;
  if (!/^order_[A-Za-z0-9]+$/.test(orderId)) return null;
  if (!/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) return null;
  if (typeof amount !== "number" || !Number.isInteger(amount) || amount <= 0) return null;
  return {
    orderId,
    keyId,
    amount,
    currency: text(row.currency) || "INR",
    bookingId: text(row.bookingId) || bookingId,
    bookingCode: text(row.bookingCode),
  };
}

export function parsePaymentVerification(value: unknown): PaymentVerification | null {
  const row = record(value);
  if (!row || typeof row.bookingId !== "string") return null;
  return {
    bookingId: row.bookingId,
    alreadyPaid: row.alreadyPaid === true,
    refunded: row.refunded === true,
    refundStatus: typeof row.refundStatus === "string" ? row.refundStatus : null,
  };
}

export function verificationOutcome(result: PaymentVerification): CheckoutVerification {
  if (result.refunded || result.refundStatus === "PENDING" || result.refundStatus === "PROCESSED") return "refunded";
  if (result.alreadyPaid) return "already_paid";
  return "confirmed";
}

export function verificationMessage(outcome: CheckoutVerification) {
  if (outcome === "refunded") return "Payment was received, but the reservation could not be confirmed. A refund has been requested.";
  if (outcome === "already_paid") return "This booking is already paid.";
  return "Payment verified. Your booking is confirmed.";
}

export function parsePayments(value: unknown): PaymentRecord[] {
  const row = record(value);
  const list = row && Array.isArray(row.payments) ? row.payments : [];
  return list.flatMap((item) => {
    const payment = record(item);
    if (!payment || typeof payment.id !== "string") return [];
    return [{
      id: payment.id,
      status: text(payment.status) || "UNKNOWN",
      amount: typeof payment.amount === "number" ? payment.amount : 0,
      currency: text(payment.currency) || "INR",
      bookingCode: text(payment.bookingCode),
      spaceTitle: text(payment.spaceTitle),
      refundStatus: typeof payment.refundStatus === "string" ? payment.refundStatus : null,
      receiptEligible: payment.receiptEligible === true,
      bookingStatus: text(payment.bookingStatus),
      parkingFee: typeof payment.parkingFee === "number" ? payment.parkingFee : 0,
      serviceFee: typeof payment.serviceFee === "number" ? payment.serviceFee : 0,
      gstAmount: typeof payment.gstAmount === "number" ? payment.gstAmount : 0,
      totalAmount: typeof payment.totalAmount === "number" ? payment.totalAmount : 0,
      start: text(payment.start),
    }];
  });
}
