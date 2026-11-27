import type { ApiClient } from "./client";
import { parsePaymentOrder, parsePaymentVerification, parsePayments, type PaymentOrder, type PaymentRecord, type PaymentVerification } from "../lib/payments";

export async function createPaymentOrder(
  client: ApiClient,
  bookingId: string,
  options: { renewOrder?: boolean } = {}
): Promise<PaymentOrder> {
  const data = await client.request<unknown>("/payments/orders", {
    method: "POST",
    body: { bookingId, ...(options.renewOrder ? { renewOrder: true } : {}) },
  });
  const order = parsePaymentOrder(data, bookingId);
  if (!order) throw new Error("The payment order could not be read.");
  return order;
}

export async function verifyPayment(
  client: ApiClient,
  input: { bookingId: string; razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string }
): Promise<PaymentVerification> {
  const data = await client.request<unknown>("/payments/verify", { method: "POST", body: input });
  const result = parsePaymentVerification(data);
  if (!result) throw new Error("The payment verification could not be read.");
  return result;
}

export async function listPayments(client: ApiClient): Promise<PaymentRecord[]> {
  const data = await client.request<unknown>("/payments");
  return parsePayments(data);
}
