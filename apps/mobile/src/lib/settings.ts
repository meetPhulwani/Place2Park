import { emailIssue, passwordIssue, phoneIssue } from "./account-rules";
import { mediaUrl } from "./media-url";

export const DELETE_CONFIRMATION = "CONFIRM";

export const NOTIFICATION_KEYS = [
  "bookingConfirmed",
  "bookingCancelled",
  "bookingReminder",
  "payment",
  "refund",
  "hostRequest",
  "hostStatus",
  "payout",
  "promo",
  "product",
] as const;

export type NotificationKey = (typeof NOTIFICATION_KEYS)[number];
export type NotificationChannel = Record<NotificationKey, boolean>;
export type NotificationPrefs = { email: NotificationChannel; inApp: NotificationChannel };

export const LOCKED_NOTIFICATIONS = new Set<NotificationKey>(["bookingConfirmed", "bookingCancelled", "payment", "refund"]);

export const NOTIFICATION_GROUPS: { title: string; items: { key: NotificationKey; label: string }[] }[] = [
  {
    title: "Booking notifications",
    items: [
      { key: "bookingConfirmed", label: "Booking confirmations" },
      { key: "bookingCancelled", label: "Booking cancellations" },
      { key: "bookingReminder", label: "Booking reminders" },
      { key: "hostRequest", label: "Host booking requests" },
      { key: "hostStatus", label: "Host booking status" },
    ],
  },
  {
    title: "Payment notifications",
    items: [
      { key: "payment", label: "Payment updates" },
      { key: "refund", label: "Refund updates" },
      { key: "payout", label: "Payout updates" },
    ],
  },
  {
    title: "Promotional notifications",
    items: [
      { key: "promo", label: "Promotional offers" },
      { key: "product", label: "Product announcements" },
    ],
  },
];

export type AccountSettings = {
  name: string;
  email: string;
  phone: string;
  image: string;
  role: string;
  status: string;
  joinedAt: string;
  hasPassword: boolean;
  googleConnected: boolean;
  notifications: NotificationPrefs;
  privacy: { showPublicHostName: boolean; marketingEmail: boolean };
  sessionsDescription: string;
};

export type ProfileDetails = {
  name: string;
  email: string;
  phone: string;
  image: string;
  role: string;
  joinedAt: string;
  preferredVehicleType: "CAR" | "BIKE";
  notifyEmail: boolean;
  notifyReminders: boolean;
};

export type PayoutDetails = {
  configured: boolean;
  verified: boolean;
  hasPassword: boolean;
  accountHolder: string;
  bankName: string;
  ifsc: string;
  accountLast4: string;
};

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const ACCOUNT = /^\d{9,18}$/;

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function text(value: unknown) {
  return typeof value === "string" ? value : "";
}

function bool(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function defaultNotifications(): NotificationPrefs {
  const channel = (): NotificationChannel => ({
    bookingConfirmed: true,
    bookingCancelled: true,
    bookingReminder: true,
    payment: true,
    refund: true,
    hostRequest: true,
    hostStatus: true,
    payout: true,
    promo: false,
    product: false,
  });
  return { email: channel(), inApp: channel() };
}

function channelFrom(value: unknown, fallback: NotificationChannel): NotificationChannel {
  const source = record(value);
  const next = { ...fallback };
  for (const key of NOTIFICATION_KEYS) {
    if (LOCKED_NOTIFICATIONS.has(key)) next[key] = true;
    else if (typeof source?.[key] === "boolean") next[key] = source[key];
  }
  return next;
}

export function roleLabel(role: string) {
  const value = role.toUpperCase();
  if (value === "PROVIDER" || value === "HOST") return "Provider";
  if (value === "ADMIN") return "Administrator";
  return "Seeker";
}

export function statusLabel(status: string) {
  if (status === "SUSPENDED") return "Suspended";
  if (status === "DELETION_PENDING") return "Deletion requested";
  if (status === "DELETED") return "Deleted";
  return "Active";
}

export function isHostRole(role: string | undefined) {
  return role === "PROVIDER" || role === "HOST" || role === "ADMIN";
}

export function isProviderRole(role: string | undefined) {
  return isHostRole(role);
}

export function isSeekerRole(role: string | undefined) {
  return role === "SEEKER" || role === "DRIVER";
}

export function parseAccountSettings(value: unknown): AccountSettings {
  const data = record(value);
  if (!data) throw new Error("Settings could not be read.");
  const defaults = defaultNotifications();
  const notifications = record(data.notifications);
  const privacy = record(data.privacy);
  const sessions = record(data.sessions);
  const joined = data.joinedAt;
  return {
    name: text(data.name),
    email: text(data.email),
    phone: text(data.phone),
    image: text(data.image),
    role: text(data.role) || "SEEKER",
    status: text(data.status) || "ACTIVE",
    joinedAt: typeof joined === "string" ? joined : "",
    hasPassword: data.hasPassword === true,
    googleConnected: data.googleConnected === true,
    notifications: {
      email: channelFrom(notifications?.email, defaults.email),
      inApp: channelFrom(notifications?.inApp, defaults.inApp),
    },
    privacy: {
      showPublicHostName: bool(privacy?.showPublicHostName, true),
      marketingEmail: bool(privacy?.marketingEmail, false),
    },
    sessionsDescription:
      text(sessions?.description) ||
      "Place2Park keeps a signed login on this device. Logging out everywhere invalidates every current login.",
  };
}

export function toggleNotification(
  current: NotificationPrefs,
  channelName: "email" | "inApp",
  key: NotificationKey,
  enabled: boolean
): NotificationPrefs {
  const next: NotificationPrefs = {
    email: { ...current.email },
    inApp: { ...current.inApp },
  };
  next[channelName][key] = LOCKED_NOTIFICATIONS.has(key) ? true : enabled;
  for (const locked of LOCKED_NOTIFICATIONS) {
    next.email[locked] = true;
    next.inApp[locked] = true;
  }
  return next;
}

export function typedConfirmation(previous: string, next: string) {
  if (next.length > previous.length + 1) return previous;
  return next.slice(0, DELETE_CONFIRMATION.length);
}

export function confirmationMatches(value: string) {
  return value === DELETE_CONFIRMATION;
}

export function profileIssues(input: { name: string; phone: string }) {
  const name = input.name.trim();
  return {
    name: name.length >= 2 && name.length <= 80 ? null : "Enter your name.",
    phone: input.phone.trim() ? phoneIssue(input.phone) : null,
  };
}

export function vehicleIssues(input: { plate: string; name?: string; make?: string; model?: string }) {
  const plate = input.plate.trim().toUpperCase();
  if (plate.length < 4 || plate.length > 15) return "Enter the vehicle number.";
  const name = (input.name ?? input.make ?? "").trim();
  if (name.length === 0) return "Enter the vehicle name.";
  if (name.length > 40) return "Vehicle name must be 40 characters or fewer.";
  return null;
}

export function passwordChangeIssues(input: { current: string; next: string; confirm: string }) {
  return {
    current: input.current.length === 0 ? "Enter your current password." : input.current.length > 100 ? "Password must be 100 characters or fewer." : null,
    next: passwordIssue(input.next),
    confirm: input.next === input.confirm ? null : "Passwords do not match.",
  };
}

export function emailChangeIssue(email: string) {
  return emailIssue(email);
}

export function maskedAccount(last4: string) {
  return /^\d{4}$/.test(last4) ? `XXXXXX${last4}` : "—";
}

export function bankIssues(input: {
  configured: boolean;
  accountHolder: string;
  bankName: string;
  ifsc: string;
  accountNumber: string;
  confirmAccountNumber: string;
  currentPassword: string;
}) {
  const errors: Record<string, string> = {};
  const holder = input.accountHolder.trim();
  const bank = input.bankName.trim();
  const ifsc = input.ifsc.trim().toUpperCase();
  const changingAccount = !input.configured || input.accountNumber.length > 0 || input.confirmAccountNumber.length > 0;
  if (holder.length < 2 || holder.length > 80) errors.accountHolder = "Enter the account holder name.";
  if (bank.length < 2 || bank.length > 80) errors.bankName = "Enter the bank name.";
  if (!IFSC.test(ifsc)) errors.ifsc = "Enter a valid IFSC code.";
  if (changingAccount) {
    if (!ACCOUNT.test(input.accountNumber)) errors.accountNumber = "Enter a valid bank account number.";
    if (input.accountNumber !== input.confirmAccountNumber) errors.confirmAccountNumber = "Account numbers do not match.";
  }
  if (input.configured && input.currentPassword.length === 0) errors.currentPassword = "Enter your current password.";
  return errors;
}

export function parseProfile(value: unknown): ProfileDetails {
  const data = record(value);
  const user = record(data?.user);
  const profile = record(data?.profile);
  if (!user) throw new Error("Profile could not be read.");
  const preferred = profile?.preferredVehicleType === "BIKE" ? "BIKE" : "CAR";
  const joined = user.createdAt;
  const rawImage = text(user.image);
  return {
    name: text(user.name),
    email: text(user.email),
    phone: text(user.phone),
    image: mediaUrl(rawImage) || rawImage,
    role: text(user.role) || "SEEKER",
    joinedAt: typeof joined === "string" ? joined : "",
    preferredVehicleType: preferred,
    notifyEmail: bool(profile?.notifyEmail, true),
    notifyReminders: bool(profile?.notifyReminders, true),
  };
}

export function parsePayoutDetails(value: unknown): PayoutDetails {
  const data = record(value);
  const profile = record(data?.payoutDetails) ?? data;
  return {
    configured: profile?.configured === true,
    verified: profile?.verified === true,
    hasPassword: profile?.hasPassword === true,
    accountHolder: text(profile?.accountHolder),
    bankName: text(profile?.bankName),
    ifsc: text(profile?.ifsc),
    accountLast4: text(profile?.accountLast4),
  };
}

export function joinedLabel(value: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
}
