/**
 * Central Resend published-template registry for Place2Park transactional mail.
 *
 * Confirmed published (UUID): Email Verification
 *   e0b754c8-b34f-411f-88f2-831bc9b24daf
 *
 * Alias defaults (must be published in the Resend dashboard before production use):
 *   welcome-email
 *   password-reset
 *   booking-confirmation-driver
 *   new-booking-request-host
 *   booking-cancelled
 *   booking-reminder
 *   payment-status-update
 *
 * Override any reference with RESEND_TEMPLATE_* env vars. Missing/empty overrides
 * disable that template (send fails — no silent HTML/text fallback on the Resend path).
 */
import { env, unwrapEnvValue } from "../config/env.js";
import {
  describeEmailError,
  isResendConfigured,
  sendMail,
  type MailDelivery,
  type OutboundMailDeps,
  type SmtpAuthConfig,
} from "./email.js";

export const DEFAULT_RESEND_TEMPLATES = {
  emailVerification: "e0b754c8-b34f-411f-88f2-831bc9b24daf",
  welcome: "welcome-email",
  passwordReset: "password-reset",
  bookingConfirmationDriver: "booking-confirmation-driver",
  newBookingRequestHost: "new-booking-request-host",
  bookingCancelled: "booking-cancelled",
  bookingReminder: "booking-reminder",
  paymentStatusUpdate: "payment-status-update",
} as const;

export type ResendTemplateKey = keyof typeof DEFAULT_RESEND_TEMPLATES;

export type TemplateMailResult = MailDelivery & {
  templateId: string;
  skipped?: false;
};

export type TemplateMailSkipped = {
  provider: "none";
  providerStatus: null;
  templateId: "";
  skipped: true;
  reason: string;
};

export type TemplateSendResult = TemplateMailResult | TemplateMailSkipped;

type TemplateCfg = SmtpAuthConfig & {
  RESEND_TEMPLATE_EMAIL_VERIFICATION?: string;
  RESEND_TEMPLATE_WELCOME?: string;
  RESEND_TEMPLATE_PASSWORD_RESET?: string;
  RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER?: string;
  RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST?: string;
  RESEND_TEMPLATE_BOOKING_CANCELLED?: string;
  RESEND_TEMPLATE_BOOKING_REMINDER?: string;
  RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE?: string;
};

const TEMPLATE_ENV_KEYS: Record<ResendTemplateKey, keyof TemplateCfg> = {
  emailVerification: "RESEND_TEMPLATE_EMAIL_VERIFICATION",
  welcome: "RESEND_TEMPLATE_WELCOME",
  passwordReset: "RESEND_TEMPLATE_PASSWORD_RESET",
  bookingConfirmationDriver: "RESEND_TEMPLATE_BOOKING_CONFIRMATION_DRIVER",
  newBookingRequestHost: "RESEND_TEMPLATE_NEW_BOOKING_REQUEST_HOST",
  bookingCancelled: "RESEND_TEMPLATE_BOOKING_CANCELLED",
  bookingReminder: "RESEND_TEMPLATE_BOOKING_REMINDER",
  paymentStatusUpdate: "RESEND_TEMPLATE_PAYMENT_STATUS_UPDATE",
};

/**
 * Resolves a published template id or alias.
 * - Test/injected cfg: if the RESEND_TEMPLATE_* key is present, that value wins (empty disables).
 * - Live config: only process.env overrides; unset → built-in default; empty string → disabled.
 */
export function resolveResendTemplateId(
  key: ResendTemplateKey,
  cfg?: Partial<SmtpAuthConfig> | SmtpAuthConfig
): string {
  const envKey = TEMPLATE_ENV_KEYS[key];
  // Injected test/cfg objects: present key wins (empty string disables).
  // The live `env` singleton always has empty strings for unset vars — ignore those
  // and read process.env so defaults still apply unless the operator set the var.
  if (cfg && cfg !== env && Object.prototype.hasOwnProperty.call(cfg, envKey)) {
    return String((cfg as TemplateCfg)[envKey] ?? "").trim();
  }
  const raw = process.env[envKey];
  if (raw !== undefined) return unwrapEnvValue(raw);
  return DEFAULT_RESEND_TEMPLATES[key];
}

export function assertResendTemplateConfigured(
  key: ResendTemplateKey,
  cfg?: Partial<SmtpAuthConfig> | SmtpAuthConfig
): string {
  const id = resolveResendTemplateId(key, cfg);
  if (!id) {
    throw Object.assign(new Error(`Resend template ${key} is not configured`), {
      provider: "resend",
      category: "template_missing",
      status: null,
    });
  }
  return id;
}

function requireNonEmpty(label: string, value: string): string {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) throw new Error(`${label} is required`);
  return trimmed;
}

function clampVar(value: string, max = 2000): string {
  return value.length <= max ? value : value.slice(0, max);
}

async function sendTemplated(
  key: ResendTemplateKey,
  input: {
    to: string;
    variables: Record<string, string | number>;
    subject?: string;
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateMailResult> {
  const mailCfg = deps.cfg ?? env;
  if (!isResendConfigured(mailCfg) && !deps.send) {
    throw Object.assign(new Error("Resend is not configured for template email"), {
      provider: "resend",
      category: "missing_provider",
    });
  }
  // Pass deps.cfg (possibly undefined) so empty process.env overrides are detected correctly.
  const templateId = assertResendTemplateConfigured(key, deps.cfg);
  const variables: Record<string, string | number> = {};
  for (const [name, raw] of Object.entries(input.variables)) {
    variables[name] = typeof raw === "number" ? raw : clampVar(String(raw));
  }
  const delivery = await sendMail(
    {
      to: input.to,
      subject: input.subject,
      template: { id: templateId, variables },
    },
    deps
  );
  return { ...delivery, templateId };
}

export async function sendEmailVerification(
  input: { to: string; userName: string; otp: string; expiryTime?: string },
  deps: OutboundMailDeps = {}
): Promise<TemplateMailResult> {
  const otp = requireNonEmpty("OTP", input.otp);
  if (!/^\d{6}$/.test(otp)) throw new Error("OTP must be a 6-digit code");
  return sendTemplated(
    "emailVerification",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        OTP: otp,
        EXPIRY_TIME: requireNonEmpty("EXPIRY_TIME", input.expiryTime ?? "5 minutes"),
      },
    },
    deps
  );
}

export async function sendWelcomeEmail(
  input: { to: string; userName: string; userId?: string },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const requestId = deps.requestId ?? (input.userId ? `welcome/${input.userId}` : undefined);
  return sendTemplated(
    "welcome",
    {
      to: input.to,
      variables: { USER_NAME: requireNonEmpty("USER_NAME", input.userName) },
    },
    { ...deps, requestId }
  );
}

export async function sendPasswordResetEmail(
  input: { to: string; userName: string; resetUrl: string; expiryTime?: string },
  deps: OutboundMailDeps = {}
): Promise<TemplateMailResult> {
  const resetUrl = requireNonEmpty("RESET_URL", input.resetUrl);
  if (!/^https?:\/\//i.test(resetUrl)) throw new Error("RESET_URL must be an absolute http(s) URL");
  return sendTemplated(
    "passwordReset",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        RESET_URL: clampVar(resetUrl),
        EXPIRY_TIME: requireNonEmpty("EXPIRY_TIME", input.expiryTime ?? "30 minutes"),
      },
    },
    deps
  );
}

export async function sendDriverBookingConfirmation(
  input: {
    to: string;
    userName: string;
    bookingReference: string;
    parkingLocation: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    vehicleDetails: string;
    amountPaid: string;
    bookingId?: string;
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const requestId =
    deps.requestId ?? (input.bookingId ? `booking-confirmation-driver/${input.bookingId}` : undefined);
  return sendTemplated(
    "bookingConfirmationDriver",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        BOOKING_REFERENCE: requireNonEmpty("BOOKING_REFERENCE", input.bookingReference),
        PARKING_LOCATION: requireNonEmpty("PARKING_LOCATION", input.parkingLocation),
        BOOKING_DATE: requireNonEmpty("BOOKING_DATE", input.bookingDate),
        START_TIME: requireNonEmpty("START_TIME", input.startTime),
        END_TIME: requireNonEmpty("END_TIME", input.endTime),
        VEHICLE_DETAILS: requireNonEmpty("VEHICLE_DETAILS", input.vehicleDetails),
        AMOUNT_PAID: requireNonEmpty("AMOUNT_PAID", input.amountPaid),
      },
    },
    { ...deps, requestId }
  );
}

export async function sendHostBookingRequest(
  input: {
    to: string;
    hostName: string;
    bookingReference: string;
    driverName: string;
    parkingLocation: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    hostEarnings: string;
    bookingId?: string;
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const requestId =
    deps.requestId ?? (input.bookingId ? `new-booking-request-host/${input.bookingId}` : undefined);
  return sendTemplated(
    "newBookingRequestHost",
    {
      to: input.to,
      variables: {
        HOST_NAME: requireNonEmpty("HOST_NAME", input.hostName),
        BOOKING_REFERENCE: requireNonEmpty("BOOKING_REFERENCE", input.bookingReference),
        DRIVER_NAME: requireNonEmpty("DRIVER_NAME", input.driverName),
        PARKING_LOCATION: requireNonEmpty("PARKING_LOCATION", input.parkingLocation),
        BOOKING_DATE: requireNonEmpty("BOOKING_DATE", input.bookingDate),
        START_TIME: requireNonEmpty("START_TIME", input.startTime),
        END_TIME: requireNonEmpty("END_TIME", input.endTime),
        HOST_EARNINGS: requireNonEmpty("HOST_EARNINGS", input.hostEarnings),
      },
    },
    { ...deps, requestId }
  );
}

export async function sendBookingCancelledEmail(
  input: {
    to: string;
    userName: string;
    bookingReference: string;
    parkingLocation: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    cancellationReason: string;
    refundStatus: string;
    bookingId?: string;
    recipientRole?: "driver" | "host";
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const role = input.recipientRole ?? "driver";
  const requestId =
    deps.requestId ??
    (input.bookingId ? `booking-cancelled/${input.bookingId}/${role}` : undefined);
  return sendTemplated(
    "bookingCancelled",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        BOOKING_REFERENCE: requireNonEmpty("BOOKING_REFERENCE", input.bookingReference),
        PARKING_LOCATION: requireNonEmpty("PARKING_LOCATION", input.parkingLocation),
        BOOKING_DATE: requireNonEmpty("BOOKING_DATE", input.bookingDate),
        START_TIME: requireNonEmpty("START_TIME", input.startTime),
        END_TIME: requireNonEmpty("END_TIME", input.endTime),
        CANCELLATION_REASON: requireNonEmpty("CANCELLATION_REASON", input.cancellationReason),
        REFUND_STATUS: requireNonEmpty("REFUND_STATUS", input.refundStatus),
      },
    },
    { ...deps, requestId }
  );
}

export async function sendBookingReminderEmail(
  input: {
    to: string;
    userName: string;
    bookingReference: string;
    parkingLocation: string;
    bookingDate: string;
    startTime: string;
    endTime: string;
    vehicleDetails: string;
    bookingId?: string;
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const requestId = deps.requestId ?? (input.bookingId ? `booking-reminder/${input.bookingId}` : undefined);
  return sendTemplated(
    "bookingReminder",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        BOOKING_REFERENCE: requireNonEmpty("BOOKING_REFERENCE", input.bookingReference),
        PARKING_LOCATION: requireNonEmpty("PARKING_LOCATION", input.parkingLocation),
        BOOKING_DATE: requireNonEmpty("BOOKING_DATE", input.bookingDate),
        START_TIME: requireNonEmpty("START_TIME", input.startTime),
        END_TIME: requireNonEmpty("END_TIME", input.endTime),
        VEHICLE_DETAILS: requireNonEmpty("VEHICLE_DETAILS", input.vehicleDetails),
      },
    },
    { ...deps, requestId }
  );
}

export async function sendPaymentStatusUpdateEmail(
  input: {
    to: string;
    userName: string;
    bookingReference: string;
    paymentStatus: string;
    amount: string;
    paymentDate: string;
    paymentReference: string;
    paymentMessage: string;
    /** Stable key segment: payment doc id or booking id + status label. */
    idempotencyKey?: string;
  },
  deps: OutboundMailDeps = {}
): Promise<TemplateSendResult> {
  const cfg = deps.cfg ?? env;
  if (!isResendConfigured(cfg) && !deps.send) {
    return { provider: "none", providerStatus: null, templateId: "", skipped: true, reason: "resend_not_configured" };
  }
  const requestId =
    deps.requestId ??
    (input.idempotencyKey ? `payment-status-update/${input.idempotencyKey}` : undefined);
  return sendTemplated(
    "paymentStatusUpdate",
    {
      to: input.to,
      variables: {
        USER_NAME: requireNonEmpty("USER_NAME", input.userName),
        BOOKING_REFERENCE: requireNonEmpty("BOOKING_REFERENCE", input.bookingReference),
        PAYMENT_STATUS: requireNonEmpty("PAYMENT_STATUS", input.paymentStatus),
        AMOUNT: requireNonEmpty("AMOUNT", input.amount),
        PAYMENT_DATE: requireNonEmpty("PAYMENT_DATE", input.paymentDate),
        PAYMENT_REFERENCE: requireNonEmpty("PAYMENT_REFERENCE", input.paymentReference),
        PAYMENT_MESSAGE: requireNonEmpty("PAYMENT_MESSAGE", input.paymentMessage),
      },
    },
    { ...deps, requestId }
  );
}

/** Fire-and-forget welcome after account creation. Never throws to the caller. */
export function queueWelcomeEmail(
  input: { to: string; userName: string; userId: string },
  deps: OutboundMailDeps = {}
) {
  void sendWelcomeEmail(input, deps).catch((err) => {
    console.error(`[email] welcome failed: ${describeEmailError(err)}`);
  });
}
