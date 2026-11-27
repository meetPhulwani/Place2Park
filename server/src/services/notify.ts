import { Notification, User } from "../models/index.js";
import { normalizeNotifications, notificationChannelAllowed } from "./account-settings.js";
import { env, isProd } from "../config/env.js";
import {
  describeEmailError,
  evaluateEmailDeliveryConfig,
  isEmailConfigured,
  isPlaceholderEmail,
  sendMail,
} from "./email.js";
import { publicPushData, sendExpoPushes } from "./push.js";

export type NotificationType =
  | "BOOKING_CONFIRMED"
  | "BOOKING_CANCELLED"
  | "BOOKING_STARTING_SOON"
  | "PAYMENT_SUCCESS"
  | "HOST_NEW_BOOKING"
  | "REVIEW_REMINDER"
  | "VEHICLE_MISMATCH"
  | "LISTING_APPROVED"
  | "LISTING_REJECTED"
  | "HOST_PAYOUT_PAID"
  | "HOST_PAYOUT_FAILED"
  | "TICKET_UPDATE";

/**
 * Writes an in-app notice unless the recipient turned that type off.
 * Booking, payment, refund, and support notices stay on.
 * Email is sent only when a provider is configured and the recipient allows it.
 */
export async function notify(
  userId: string,
  type: NotificationType,
  title: string,
  body: string,
  data: Record<string, unknown> = {}
) {
  const user = await User.findById(userId).select("email notifications pushTokens");
  const prefs = user ? normalizeNotifications(user.notifications) : undefined;
  const inApp = !user || notificationChannelAllowed(prefs, type, "inApp");
  if (inApp) {
    await Notification.create({ userId, type, title, body, data });
    void sendExpoPushes(user?.pushTokens, title, body, publicPushData(data)).catch((err) => {
      console.error("[push] delivery failed", err instanceof Error ? err.name : "Error");
    });
  }
  await sendEmailIfConfigured(user, type, title, body);
}

/** These types use published Resend templates from booking-emails.ts (not plain text). */
const TEMPLATE_EMAIL_TYPES = new Set<NotificationType>([
  "BOOKING_CONFIRMED",
  "HOST_NEW_BOOKING",
  "BOOKING_CANCELLED",
  "BOOKING_STARTING_SOON",
  "PAYMENT_SUCCESS",
]);

async function sendEmailIfConfigured(
  user: { email?: string; notifications?: unknown } | null,
  type: NotificationType,
  subject: string,
  text: string
) {
  if (TEMPLATE_EMAIL_TYPES.has(type)) return;
  if (!isEmailConfigured()) return;
  const report = evaluateEmailDeliveryConfig(env, isProd);
  if (isProd && !report.sendEnabled) return;
  try {
    if (!user?.email || !notificationChannelAllowed(normalizeNotifications(user.notifications), type, "email")) return;
    if (isPlaceholderEmail(user.email)) {
      console.warn("[email] skipped user notification; stored address uses a placeholder domain");
      return;
    }
    await sendMail({ to: user.email, subject, text });
  } catch (e) {
    console.error(`[email] notify failed: ${describeEmailError(e)}`);
  }
}
