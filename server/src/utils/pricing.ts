import { GST_ON_SERVICE_FEE_PCT, PLATFORM_FEE_PCT, SERVICE_FEE_PCT } from "./constants.js";

export interface Quote {
  durationMins: number;
  baseAmount: number; // paise — parking charge
  serviceFee: number; // paise — seeker platform fee (5%)
  gstAmount: number; // paise — GST on serviceFee only (18%)
  totalAmount: number; // paise — seeker total payable
  platformFee: number; // paise — host commission (10%), not part of seeker bill
  hostEarning: number; // paise — host net after commission
}

/**
 * Single source of truth for money math. All amounts in paise.
 * Never accept computed prices from the client.
 *
 * Seeker total = parking + platform fee + GST(on platform fee).
 * Host commission stays 10% of parking and is not billed to the seeker.
 *
 * New bookings only. Stored Booking totals are historical records and must not
 * be rewritten from this helper.
 */
export function computeQuote(pricePerHourPaise: number, durationMins: number): Quote {
  if (!Number.isFinite(pricePerHourPaise) || pricePerHourPaise < 0) {
    throw new Error("Price must be a non-negative finite amount in paise.");
  }
  if (!Number.isFinite(durationMins) || durationMins <= 0) {
    throw new Error("Duration must be a positive finite number of minutes.");
  }
  const baseAmount = Math.round((pricePerHourPaise * durationMins) / 60);
  const serviceFee = Math.round((baseAmount * SERVICE_FEE_PCT) / 100);
  const gstAmount = Math.round((serviceFee * GST_ON_SERVICE_FEE_PCT) / 100);
  const platformFee = Math.round((baseAmount * PLATFORM_FEE_PCT) / 100);
  return {
    durationMins,
    baseAmount,
    serviceFee,
    gstAmount,
    totalAmount: baseAmount + serviceFee + gstAmount,
    platformFee,
    hostEarning: baseAmount - platformFee,
  };
}

/**
 * Seeker-facing quote. Does not expose host commission or host earnings.
 * `platformFee` remains the driver/service fee alias for existing clients.
 */
export function publicQuote(pricePerHourPaise: number, durationMins: number) {
  const quote = computeQuote(pricePerHourPaise, durationMins);
  return {
    parkingFee: quote.baseAmount,
    platformFee: quote.serviceFee,
    serviceFee: quote.serviceFee,
    gstAmount: quote.gstAmount,
    total: quote.totalAmount,
    durationMins: quote.durationMins,
    baseAmount: quote.baseAmount,
    totalAmount: quote.totalAmount,
  };
}
