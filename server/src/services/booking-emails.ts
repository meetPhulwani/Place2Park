import { Booking, Payment, User } from "../models/index.js";
import {
  describeEmailError,
  isPlaceholderEmail,
  type OutboundMailDeps,
} from "./email.js";
import {
  sendBookingCancelledEmail,
  sendBookingReminderEmail,
  sendDriverBookingConfirmation,
  sendHostBookingRequest,
  sendPaymentStatusUpdateEmail,
} from "./email-templates.js";
import { formatBookingDate, formatBookingTime, formatMoneyInr } from "../utils/format.js";
import { notificationChannelAllowed, normalizeNotifications } from "./account-settings.js";

/** Remind drivers this many minutes before a confirmed booking starts. */
export const BOOKING_REMINDER_LEAD_MINS = 60;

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
  cancelReason?: string | null;
  /** Populated space doc, ObjectId, or unset — accept any shape from Booking hydrate. */
  spaceId?: unknown;
};

export type CancelInitiator = "seeker" | "provider" | "admin";

export type RefundStatusLabel = "PENDING" | "PROCESSED" | "FAILED" | null;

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

function bookingReference(booking: BookingEmailSource): string {
  const bookingId = String(booking._id);
  return String(booking.code || "").trim() || bookingId;
}

/** Human-readable refund line for cancel emails. Never claims success until PROCESSED. */
export function formatRefundStatusForEmail(status: RefundStatusLabel): string {
  if (status === "PROCESSED") return "Refund completed";
  if (status === "PENDING") return "Refund requested — awaiting payment provider confirmation";
  if (status === "FAILED") return "Refund failed — contact support";
  return "No refund applicable";
}

export function cancellationReasonForRecipient(
  initiator: CancelInitiator,
  recipient: "driver" | "host",
  storedReason?: string | null
): string {
  const custom = String(storedReason || "").trim();
  if (custom) return custom;
  if (initiator === "admin") return "Cancelled by Place2Park support";
  if (initiator === "provider") {
    return recipient === "host" ? "You cancelled this booking" : "Cancelled by the parking host";
  }
  return recipient === "driver" ? "You cancelled this booking" : "Cancelled by the driver";
}

export function resolveCancelInitiator(opts: {
  byUserId: string;
  isAdmin: boolean;
  driverId: unknown;
  hostId: unknown;
}): CancelInitiator {
  if (opts.isAdmin) return "admin";
  if (String(opts.hostId) === opts.byUserId) return "provider";
  if (String(opts.driverId) === opts.byUserId) return "seeker";
  return "seeker";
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
  const reference = bookingReference(booking);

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

/**
 * Notify affected participants after a successful cancellation.
 * Failures never throw. Idempotent via `booking-cancelled/{id}/{role}`.
 */
export async function sendCancelledBookingEmails(
  booking: BookingEmailSource,
  opts: { initiator: CancelInitiator; refundStatus: RefundStatusLabel },
  deps: OutboundMailDeps = {}
) {
  const bookingId = String(booking._id);
  const location = parkingLocation(booking);
  const bookingDate = formatBookingDate(booking.start);
  const startTime = formatBookingTime(booking.start);
  const endTime = formatBookingTime(booking.end);
  const reference = bookingReference(booking);
  const refundStatus = formatRefundStatusForEmail(opts.refundStatus);

  const [driver, host] = await Promise.all([
    User.findById(booking.userId).select("email name notifications"),
    User.findById(booking.hostId).select("email name notifications"),
  ]);

  const sendOne = async (role: "driver" | "host", user: { email?: string; name?: string; notifications?: unknown } | null) => {
    if (!user?.email || isPlaceholderEmail(user.email)) return;
    const prefs = normalizeNotifications(user.notifications);
    if (!notificationChannelAllowed(prefs, "BOOKING_CANCELLED", "email")) return;
    try {
      await sendBookingCancelledEmail(
        {
          to: user.email,
          userName: user.name || "there",
          bookingReference: reference,
          parkingLocation: location,
          bookingDate,
          startTime,
          endTime,
          cancellationReason: cancellationReasonForRecipient(opts.initiator, role, booking.cancelReason),
          refundStatus,
          bookingId,
          recipientRole: role,
        },
        deps
      );
    } catch (err) {
      console.error(`[email] booking cancelled (${role}) failed: ${describeEmailError(err)}`);
    }
  };

  // Seeker cancel → both; provider cancel → driver (and host ack); admin → both.
  if (opts.initiator === "provider") {
    await sendOne("driver", driver);
    await sendOne("host", host);
  } else {
    await sendOne("driver", driver);
    await sendOne("host", host);
  }
}

export type PaymentStatusEmailInput = {
  booking: BookingEmailSource;
  paymentStatus: string;
  amountPaise: number;
  paymentDate?: Date | string | null;
  paymentReference: string;
  paymentMessage: string;
  /** Unique status key for idempotency, e.g. PAID / FAILED / REFUND_PENDING / REFUNDED. */
  statusKey: string;
  paymentId?: string | null;
};

/**
 * Driver payment-status-update template after a verified backend status change.
 * Never throws. Idempotent via `payment-status-update/{paymentOrBookingId}/{statusKey}`.
 */
export async function sendPaymentStatusEmail(input: PaymentStatusEmailInput, deps: OutboundMailDeps = {}) {
  const bookingId = String(input.booking._id);
  const reference = bookingReference(input.booking);
  const driver = await User.findById(input.booking.userId).select("email name notifications");
  if (!driver?.email || isPlaceholderEmail(driver.email)) return;
  const prefs = normalizeNotifications(driver.notifications);
  if (!notificationChannelAllowed(prefs, "PAYMENT_SUCCESS", "email")) return;

  const paymentDate = input.paymentDate
    ? `${formatBookingDate(input.paymentDate)}, ${formatBookingTime(input.paymentDate)}`
    : formatBookingDate(new Date());
  const idempotencyKey = `${input.paymentId || bookingId}/${input.statusKey}`;

  try {
    await sendPaymentStatusUpdateEmail(
      {
        to: driver.email,
        userName: driver.name || "there",
        bookingReference: reference,
        paymentStatus: input.paymentStatus,
        amount: formatMoneyInr(input.amountPaise),
        paymentDate,
        paymentReference: String(input.paymentReference || "").trim() || "—",
        paymentMessage: input.paymentMessage,
        idempotencyKey,
      },
      deps
    );
  } catch (err) {
    console.error(`[email] payment status update failed: ${describeEmailError(err)}`);
  }
}

/**
 * Claim + send booking-reminder for one confirmed upcoming booking.
 * Rechecks status immediately before send. Never includes access codes.
 */
export async function sendBookingReminderIfEligible(
  bookingId: string,
  deps: OutboundMailDeps = {},
  now = new Date()
): Promise<"sent" | "skipped" | "claimed_failed"> {
  const leadMs = BOOKING_REMINDER_LEAD_MINS * 60_000;
  const windowEnd = new Date(now.getTime() + leadMs);

  const claimed = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      status: "CONFIRMED",
      start: { $gt: now, $lte: windowEnd },
      reminderEmailSentAt: { $exists: false },
    },
    { $set: { reminderEmailSentAt: now } },
    { new: true }
  ).populate<{ spaceId: { title?: string } }>("spaceId", "title");

  if (!claimed) return "skipped";

  // Recheck: only CONFIRMED + still upcoming + paid (not unpaid hold).
  const payment = await Payment.findOne({ bookingId: claimed._id }).select("status");
  if (claimed.status !== "CONFIRMED" || claimed.start.getTime() <= Date.now()) {
    await Booking.updateOne({ _id: claimed._id }, { $unset: { reminderEmailSentAt: 1 } });
    return "claimed_failed";
  }
  if (!payment || payment.status !== "PAID") {
    await Booking.updateOne({ _id: claimed._id }, { $unset: { reminderEmailSentAt: 1 } });
    return "claimed_failed";
  }

  const driver = await User.findById(claimed.userId).select("email name notifications");
  if (!driver?.email || isPlaceholderEmail(driver.email)) return "skipped";
  const prefs = normalizeNotifications(driver.notifications);
  if (!notificationChannelAllowed(prefs, "BOOKING_STARTING_SOON", "email")) return "skipped";

  const source = claimed as unknown as BookingEmailSource;
  try {
    await sendBookingReminderEmail(
      {
        to: driver.email,
        userName: driver.name || "there",
        bookingReference: bookingReference(source),
        parkingLocation: parkingLocation(source),
        bookingDate: formatBookingDate(claimed.start),
        startTime: formatBookingTime(claimed.start),
        endTime: formatBookingTime(claimed.end),
        vehicleDetails: vehicleDetails(source),
        bookingId: String(claimed._id),
      },
      deps
    );
    return "sent";
  } catch (err) {
    // Allow a later sweep to retry after a provider failure.
    await Booking.updateOne({ _id: claimed._id }, { $unset: { reminderEmailSentAt: 1 } });
    console.error(`[email] booking reminder failed: ${describeEmailError(err)}`);
    return "claimed_failed";
  }
}

/**
 * Sweep confirmed upcoming bookings and send reminders.
 * Designed for the existing 5-minute maintenance timer (no new queue deps).
 */
export async function runBookingReminderSweep(deps: OutboundMailDeps = {}, now = new Date()) {
  const leadMs = BOOKING_REMINDER_LEAD_MINS * 60_000;
  const windowEnd = new Date(now.getTime() + leadMs);
  const candidates = await Booking.find({
    status: "CONFIRMED",
    start: { $gt: now, $lte: windowEnd },
    reminderEmailSentAt: { $exists: false },
  })
    .select("_id")
    .limit(100)
    .lean();

  let sent = 0;
  for (const row of candidates) {
    const result = await sendBookingReminderIfEligible(String(row._id), deps, now);
    if (result === "sent") sent += 1;
  }
  return { examined: candidates.length, sent };
}
