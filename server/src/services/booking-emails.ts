import { User } from "../models/index.js";
import {
  describeEmailError,
  isPlaceholderEmail,
  type OutboundMailDeps,
} from "./email.js";
import {
  sendDriverBookingConfirmation,
  sendHostBookingRequest,
} from "./email-templates.js";
import { formatBookingDate, formatBookingTime, formatMoneyInr } from "../utils/format.js";
import { notificationChannelAllowed, normalizeNotifications } from "./account-settings.js";

export type BookingEmailSource = {
  _id: unknown;
  code: string;
  userId: unknown;
  hostId: unknown;
  start: Date;
  end: Date;
  vehicleType?: string | null;
  vehiclePlate?: string | null;
  totalAmount: number;
  hostEarning: number;
  /** Populated space doc, ObjectId, or unset — accept any shape from Booking hydrate. */
  spaceId?: unknown;
};

function parkingLocation(booking: BookingEmailSource): string {
  const space = booking.spaceId;
  if (space && typeof space === "object" && space !== null && "title" in space) {
    const title = (space as { title?: unknown }).title;
    if (title != null && String(title).trim()) return String(title);
  }
  return "Parking space";
}

function vehicleDetails(booking: BookingEmailSource): string {
  const type = String(booking.vehicleType || "CAR").toUpperCase();
  const plate = String(booking.vehiclePlate || "").trim().toUpperCase();
  return plate ? `${type} · ${plate}` : type;
}

/**
 * Sends driver + host Resend template emails after a paid confirmation.
 * Failures are logged and never thrown — payment/booking must not roll back.
 * Idempotent via Resend Idempotency-Key `booking-confirmation-driver/{id}`
 * and `new-booking-request-host/{id}`. Never includes access codes.
 */
export async function sendPaidBookingEmails(booking: BookingEmailSource, deps: OutboundMailDeps = {}) {
  const bookingId = String(booking._id);
  const location = parkingLocation(booking);
  const bookingDate = formatBookingDate(booking.start);
  const startTime = formatBookingTime(booking.start);
  const endTime = formatBookingTime(booking.end);
  const reference = String(booking.code || "").trim() || bookingId;

  const [driver, host] = await Promise.all([
    User.findById(booking.userId).select("email name notifications"),
    User.findById(booking.hostId).select("email name notifications"),
  ]);

  if (driver?.email && !isPlaceholderEmail(driver.email)) {
    const prefs = normalizeNotifications(driver.notifications);
    if (notificationChannelAllowed(prefs, "BOOKING_CONFIRMED", "email")) {
      try {
        await sendDriverBookingConfirmation(
          {
            to: driver.email,
            userName: driver.name || "there",
            bookingReference: reference,
            parkingLocation: location,
            bookingDate,
            startTime,
            endTime,
            vehicleDetails: vehicleDetails(booking),
            amountPaid: formatMoneyInr(booking.totalAmount),
            bookingId,
          },
          deps
        );
      } catch (err) {
        console.error(`[email] driver booking confirmation failed: ${describeEmailError(err)}`);
      }
    }
  }

  if (host?.email && !isPlaceholderEmail(host.email)) {
    const prefs = normalizeNotifications(host.notifications);
    if (notificationChannelAllowed(prefs, "HOST_NEW_BOOKING", "email")) {
      try {
        await sendHostBookingRequest(
          {
            to: host.email,
            hostName: host.name || "there",
            bookingReference: reference,
            driverName: driver?.name || "Driver",
            parkingLocation: location,
            bookingDate,
            startTime,
            endTime,
            hostEarnings: formatMoneyInr(booking.hostEarning),
            bookingId,
          },
          deps
        );
      } catch (err) {
        console.error(`[email] host booking request failed: ${describeEmailError(err)}`);
      }
    }
  }
}
