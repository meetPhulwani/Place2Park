export function receiptEligible(bookingStatus: string, paymentStatus: string, refundStatus: string | null) {
  if (bookingStatus !== "COMPLETED") return false;
  if (paymentStatus === "REFUNDED") return false;
  if (refundStatus === "PENDING" || refundStatus === "PROCESSED") return false;
  return paymentStatus === "PAID";
}
