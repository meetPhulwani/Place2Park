import { Router } from "express";
import multer from "multer";
import * as auth from "../controllers/auth.controller.js";
import * as users from "../controllers/users.controller.js";
import * as parking from "../controllers/parking.controller.js";
import * as bookings from "../controllers/bookings.controller.js";
import * as payments from "../controllers/payments.controller.js";
import * as engagement from "../controllers/engagement.controller.js";
import * as host from "../controllers/host.controller.js";
import * as payouts from "../controllers/payouts.controller.js";
import * as uploads from "../controllers/uploads.controller.js";
import * as support from "../controllers/support.controller.js";
import * as faqs from "../controllers/faqs.controller.js";
import * as account from "../controllers/account.controller.js";
import { authenticate, hostOnly, maybeAuthenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { asyncHandler } from "../middleware/error.js";
import {
  BOOKING_RATE_LIMIT,
  BOOKING_RATE_WINDOW_MS,
  PAYMENT_ORDER_LIMIT,
  PAYMENT_ORDER_WINDOW_MS,
  apiLimiter,
  googleAuthLimiter,
  loginAccountLimiter,
  loginIpLimiter,
  otpResendAccountLimiter,
  otpResendIpLimiter,
  otpVerifyChallengeLimiter,
  otpVerifyIpLimiter,
  passwordResetAccountLimiter,
  passwordResetIpLimiter,
  passwordResetTokenLimiter,
  positiveIntEnv,
  rateLimit,
  signupAccountLimiter,
  signupIpLimiter,
  WEBHOOK_RATE_LIMIT,
  WEBHOOK_RATE_WINDOW_MS,
  ipKey,
} from "../utils/rate-limit.js";
import {
  blockSlotSchema, bookingRequestSchema, createPaymentOrderSchema, emailOtpResendSchema,
  accountCodeSchema, accountEmailRequestSchema, accountNameSchema, accountPasswordSchema, accountPhoneRequestSchema,
  consentTypeSchema, deleteAccountSchema, emailOtpVerifySchema, emptyBodySchema, favoriteSchema, forgotPasswordSchema, googleLoginSchema, googleRegistrationSchema,
  listingSchema, listingStatusSchema, loginSchema, payoutDetailsUpdateSchema, payoutProfileSchema,
  notificationPrefsSchema, privacyPrefsSchema, profileSchema, pushTokenSchema, reportSchema, resetPasswordSchema, reviewSchema, reviewReportSchema, signupSchema,
  faqFeedbackSchema,
  supportTicketSchema, ticketReplySchema, userReportSchema,
  vehicleSchema, vehicleCheckSchema, arrivalCodeSchema, verifyPaymentSchema,
} from "../utils/validation.js";
import { ALLOWED_UPLOAD_TYPES, MAX_UPLOAD_BYTES } from "../services/media.js";

const r = Router();
const a = asyncHandler;

r.param("id", (_req, res, next, value) => {
  if (!/^[a-fA-F0-9]{24}$/.test(String(value))) {
    res.status(400).json({ success: false, message: "Invalid id." });
    return;
  }
  next();
});
r.param("kind", (_req, res, next, value) => {
  if (value !== "USER_REPORT" && value !== "SUPPORT") {
    res.status(404).json({ success: false, message: "Not found." });
    return;
  }
  next();
});

r.use(apiLimiter);

// ---- Auth
r.post("/auth/signup", signupIpLimiter, signupAccountLimiter, validate(signupSchema), a(auth.signup));
r.post("/auth/email-otp/resend", otpResendIpLimiter, otpResendAccountLimiter, validate(emailOtpResendSchema), a(auth.requestEmailOtpResend));
r.post("/auth/email-otp/verify", otpVerifyIpLimiter, otpVerifyChallengeLimiter, validate(emailOtpVerifySchema), a(auth.verifyEmailOtp));
r.post("/auth/login", loginIpLimiter, loginAccountLimiter, validate(loginSchema), a(auth.login));
r.post("/auth/google", googleAuthLimiter, validate(googleLoginSchema), a(auth.googleLogin));
r.post("/auth/google/complete", googleAuthLimiter, validate(googleRegistrationSchema), a(auth.googleRegister));
r.get("/auth/me", authenticate, a(auth.me));
r.post("/auth/forgot-password", passwordResetIpLimiter, passwordResetAccountLimiter, validate(forgotPasswordSchema), a(auth.forgotPassword));
r.post("/auth/reset-password", passwordResetIpLimiter, passwordResetTokenLimiter, validate(resetPasswordSchema), a(auth.resetPassword));

// ---- Users
r.patch("/users/me", authenticate, validate(profileSchema), a(users.updateProfile));
r.get("/users/me/profile", authenticate, a(users.getProfile));
r.put("/users/me/profile", authenticate, validate(profileSchema), a(users.updateProfile));
r.post("/users/me/become-host", authenticate, validate(emptyBodySchema), a(users.becomeHost));
r.get("/account/settings", authenticate, a(account.settings));
r.patch("/account/name", authenticate, rateLimit("account-name", positiveIntEnv("RATE_LIMIT_ACCOUNT_NAME", 20), positiveIntEnv("RATE_LIMIT_ACCOUNT_NAME_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(accountNameSchema), a(account.name));
r.post("/account/email/request", authenticate, rateLimit("account-email", positiveIntEnv("RATE_LIMIT_ACCOUNT_EMAIL", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_EMAIL_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(accountEmailRequestSchema), a(account.emailRequest));
r.post("/account/email/confirm", authenticate, rateLimit("account-email", positiveIntEnv("RATE_LIMIT_ACCOUNT_EMAIL", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_EMAIL_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(accountCodeSchema), a(account.emailConfirm));
r.post("/account/phone/request", authenticate, rateLimit("account-phone", positiveIntEnv("RATE_LIMIT_ACCOUNT_PHONE", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_PHONE_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(accountPhoneRequestSchema), a(account.phoneRequest));
r.post("/account/phone/confirm", authenticate, rateLimit("account-phone", positiveIntEnv("RATE_LIMIT_ACCOUNT_PHONE", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_PHONE_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(accountCodeSchema), a(account.phoneConfirm));
r.post("/account/password", authenticate, rateLimit("account-password", positiveIntEnv("RATE_LIMIT_ACCOUNT_PASSWORD", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_PASSWORD_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(accountPasswordSchema), a(account.password));
r.post("/account/sessions/revoke", authenticate, rateLimit("account-sessions", positiveIntEnv("RATE_LIMIT_ACCOUNT_SESSIONS", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_SESSIONS_WINDOW_MS", 15 * 60_000, 86_400_000)), validate(emptyBodySchema), a(account.sessions));
r.put("/account/notifications", authenticate, rateLimit("account-notifications", positiveIntEnv("RATE_LIMIT_ACCOUNT_NOTIFICATIONS", 30), positiveIntEnv("RATE_LIMIT_ACCOUNT_NOTIFICATIONS_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(notificationPrefsSchema), a(account.notifications));
r.post("/account/push-token", authenticate, rateLimit("account-push", positiveIntEnv("RATE_LIMIT_ACCOUNT_PUSH", 20), positiveIntEnv("RATE_LIMIT_ACCOUNT_PUSH_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(pushTokenSchema), a(account.pushToken));
r.put("/account/privacy", authenticate, rateLimit("account-privacy", positiveIntEnv("RATE_LIMIT_ACCOUNT_PRIVACY", 20), positiveIntEnv("RATE_LIMIT_ACCOUNT_PRIVACY_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(privacyPrefsSchema), a(account.privacy));
r.get("/account/consent", authenticate, a(account.consent));
r.post("/account/consent/accept", authenticate, rateLimit("account-consent", positiveIntEnv("RATE_LIMIT_ACCOUNT_CONSENT", 30), positiveIntEnv("RATE_LIMIT_ACCOUNT_CONSENT_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(consentTypeSchema), a(account.acceptConsent));
r.post("/account/consent/withdraw", authenticate, rateLimit("account-consent", positiveIntEnv("RATE_LIMIT_ACCOUNT_CONSENT", 30), positiveIntEnv("RATE_LIMIT_ACCOUNT_CONSENT_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(consentTypeSchema), a(account.withdrawConsent));
r.get("/account/export", authenticate, rateLimit("account-export", positiveIntEnv("RATE_LIMIT_ACCOUNT_EXPORT", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_EXPORT_WINDOW_MS", 15 * 60_000, 86_400_000)), a(account.download));
r.delete("/account/photo", authenticate, rateLimit("account-photo", positiveIntEnv("RATE_LIMIT_ACCOUNT_PHOTO", 10), positiveIntEnv("RATE_LIMIT_ACCOUNT_PHOTO_WINDOW_MS", 10 * 60_000, 86_400_000)), a(account.removePhoto));
r.get("/account/security", authenticate, a(account.security));
r.post(
  "/account/delete",
  authenticate,
  rateLimit("account-delete", positiveIntEnv("RATE_LIMIT_ACCOUNT_DELETE", 5), positiveIntEnv("RATE_LIMIT_ACCOUNT_DELETE_WINDOW_MS", 15 * 60_000, 86_400_000)),
  validate(deleteAccountSchema),
  a(account.remove)
);
r.get("/users/me/dashboard", authenticate, a(users.dashboard));
r.get("/users/me/vehicles", authenticate, a(users.listVehicles));
r.post("/users/me/vehicles", authenticate, validate(vehicleSchema), a(users.addVehicle));
r.delete("/users/me/vehicles/:id", authenticate, a(users.removeVehicle));

// ---- Parking discovery
r.get("/platform/notice", a(async (req, res) => {
  const { publicNotice } = await import("../controllers/console-admins.controller.js");
  await publicNotice(req, res);
}));
r.get("/parking/search", a(parking.search));
r.get("/parking/areas", parking.knownAreas);
r.get("/parking/places/suggest", rateLimit("places-suggest", 40, 60_000), a(parking.suggestPlaces));
r.get("/parking/places/details", rateLimit("places-details", 40, 60_000), a(parking.placeDetails));
r.get("/parking/stats", a(parking.stats));
r.get("/parking/:id/quote", a(parking.quote));
r.get("/parking/:id", maybeAuthenticate, a(parking.detail));

// ---- Bookings
r.post("/bookings", authenticate, rateLimit("booking", positiveIntEnv("RATE_LIMIT_BOOKING", BOOKING_RATE_LIMIT), positiveIntEnv("RATE_LIMIT_BOOKING_WINDOW_MS", BOOKING_RATE_WINDOW_MS, 86_400_000)), validate(bookingRequestSchema), a(bookings.create));
r.get("/bookings", authenticate, a(bookings.listMine));
r.get("/bookings/:id", authenticate, a(bookings.detail));
r.post("/bookings/:id/cancel", authenticate, rateLimit("booking-cancel", positiveIntEnv("RATE_LIMIT_BOOKING_CANCEL", 10), positiveIntEnv("RATE_LIMIT_BOOKING_CANCEL_WINDOW_MS", 10 * 60_000, 86_400_000)), a(bookings.cancel));

// ---- Payments
r.post("/payments/orders", authenticate, rateLimit("pay-order", positiveIntEnv("RATE_LIMIT_PAYMENT_ORDER", PAYMENT_ORDER_LIMIT), positiveIntEnv("RATE_LIMIT_PAYMENT_ORDER_WINDOW_MS", PAYMENT_ORDER_WINDOW_MS, 86_400_000)), validate(createPaymentOrderSchema), a(payments.createOrder));
r.post("/payments/verify", authenticate, rateLimit("pay-verify", positiveIntEnv("RATE_LIMIT_PAYMENT_VERIFY", 20), positiveIntEnv("RATE_LIMIT_PAYMENT_VERIFY_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(verifyPaymentSchema), a(payments.verify));
r.post("/payments/mock-confirm", authenticate, a(payments.mockConfirm));
r.post("/payments/webhook", rateLimit("webhook", positiveIntEnv("RATE_LIMIT_WEBHOOK", WEBHOOK_RATE_LIMIT), positiveIntEnv("RATE_LIMIT_WEBHOOK_WINDOW_MS", WEBHOOK_RATE_WINDOW_MS, 86_400_000), { key: ipKey, audit: "payment" }), a(payments.webhook));
r.get("/payments", authenticate, a(payments.listMine));
r.get("/payments/:id/receipt", authenticate, a(payments.receipt));

// ---- Reviews / favorites / reports / notifications
r.get("/reviews/pending", authenticate, a(engagement.pendingReviews));
r.post("/reviews/pending/:id/skip", authenticate, rateLimit("review-skip", positiveIntEnv("RATE_LIMIT_REVIEW", 10), positiveIntEnv("RATE_LIMIT_REVIEW_WINDOW_MS", 60 * 60_000, 86_400_000)), a(engagement.skipReview));
r.post("/reviews", authenticate, rateLimit("review", positiveIntEnv("RATE_LIMIT_REVIEW", 10), positiveIntEnv("RATE_LIMIT_REVIEW_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(reviewSchema), a(engagement.createReview));
r.post("/reviews/:id/report", authenticate, rateLimit("review-report", positiveIntEnv("RATE_LIMIT_REPORT", 5), positiveIntEnv("RATE_LIMIT_REPORT_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(reviewReportSchema), a(engagement.reportReviewHandler));
r.get("/favorites", authenticate, a(engagement.listFavorites));
r.post("/favorites/toggle", authenticate, rateLimit("favorite", positiveIntEnv("RATE_LIMIT_FAVORITE", 60), positiveIntEnv("RATE_LIMIT_FAVORITE_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(favoriteSchema), a(engagement.toggleFavorite));
r.post("/reports", authenticate, rateLimit("report", positiveIntEnv("RATE_LIMIT_REPORT", 5), positiveIntEnv("RATE_LIMIT_REPORT_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(reportSchema), a(engagement.createReport));
r.get("/faqs", a(faqs.list));
r.post("/faqs/:id/feedback", maybeAuthenticate, rateLimit("faq-feedback", positiveIntEnv("RATE_LIMIT_FAQ_FEEDBACK", 30), positiveIntEnv("RATE_LIMIT_FAQ_FEEDBACK_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(faqFeedbackSchema), a(faqs.feedback));
r.get("/support/bookings", authenticate, a(support.bookings));
r.post("/support/reports", authenticate, rateLimit("support-report", positiveIntEnv("RATE_LIMIT_SUPPORT_REPORT", 5), positiveIntEnv("RATE_LIMIT_SUPPORT_REPORT_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(userReportSchema), a(support.createReport));
r.post("/support/tickets", authenticate, rateLimit("support-ticket", positiveIntEnv("RATE_LIMIT_SUPPORT_TICKET", 8), positiveIntEnv("RATE_LIMIT_SUPPORT_TICKET_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(supportTicketSchema), a(support.createTicket));
r.get("/support/mine", authenticate, a(support.mine));
r.get("/support/cases/:kind/:id", authenticate, a(support.detail));
r.post("/support/cases/:kind/:id/messages", authenticate, rateLimit("support-message", positiveIntEnv("RATE_LIMIT_SUPPORT_MESSAGE", 20), positiveIntEnv("RATE_LIMIT_SUPPORT_MESSAGE_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(ticketReplySchema), a(support.reply));
r.get("/notifications", authenticate, a(users.listNotifications));

// ---- Host
r.get("/host/overview", authenticate, hostOnly, a(host.overview));
r.get("/host/listings", authenticate, hostOnly, a(host.listListings));
r.post("/host/listings", authenticate, hostOnly, rateLimit("listing-create", positiveIntEnv("RATE_LIMIT_LISTING_CREATE", 10), positiveIntEnv("RATE_LIMIT_LISTING_CREATE_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(listingSchema), a(host.createListing));
r.get("/host/listings/:id", authenticate, hostOnly, a(host.getListing));
r.put("/host/listings/:id", authenticate, hostOnly, rateLimit("listing-update", positiveIntEnv("RATE_LIMIT_LISTING_UPDATE", 30), positiveIntEnv("RATE_LIMIT_LISTING_UPDATE_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(listingSchema), a(host.updateListing));
r.post("/host/listings/:id/status", authenticate, hostOnly, validate(listingStatusSchema), a(host.setListingStatus));
r.patch("/host/listings/:id/status", authenticate, hostOnly, validate(listingStatusSchema), a(host.setListingStatus));
r.get("/host/calendar", authenticate, hostOnly, a(host.calendar));
r.post("/host/calendar/block", authenticate, hostOnly, validate(blockSlotSchema), a(host.blockSlot));
r.delete("/host/calendar/block/:id", authenticate, hostOnly, a(host.unblockSlot));
r.get("/host/bookings", authenticate, hostOnly, a(host.listBookings));
r.post("/host/bookings/:id/vehicle-check", authenticate, hostOnly, rateLimit("vehicle-check", positiveIntEnv("RATE_LIMIT_REVIEW", 20), positiveIntEnv("RATE_LIMIT_REVIEW_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(vehicleCheckSchema), a(host.checkVehicle));
r.post("/host/bookings/:id/access-code", authenticate, hostOnly, rateLimit("arrival-code", positiveIntEnv("RATE_LIMIT_REVIEW", 10), positiveIntEnv("RATE_LIMIT_REVIEW_WINDOW_MS", 60 * 60_000, 86_400_000)), validate(arrivalCodeSchema), a(host.submitArrivalCode));
r.get("/host/earnings", authenticate, hostOnly, a(host.earnings));
r.get("/host/payout-profile", authenticate, hostOnly, a(payouts.getPayoutProfile));
r.put("/host/payout-profile", authenticate, hostOnly, rateLimit("payout-details", positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS", 10), positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(payoutProfileSchema), a(payouts.updatePayoutProfile));
r.get("/payout-details", authenticate, hostOnly, rateLimit("payout-details-read", positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS_READ", 60), positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS_WINDOW_MS", 10 * 60_000, 86_400_000)), a(payouts.getPayoutDetails));
r.post("/payout-details", authenticate, hostOnly, rateLimit("payout-details", positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS", 10), positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(payoutProfileSchema), a(payouts.createPayoutDetails));
r.patch("/payout-details", authenticate, hostOnly, rateLimit("payout-details", positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS", 10), positiveIntEnv("RATE_LIMIT_PAYOUT_DETAILS_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(payoutDetailsUpdateSchema), a(payouts.patchPayoutDetails));
r.post("/host/payouts/request", authenticate, hostOnly, rateLimit("payout-request", positiveIntEnv("RATE_LIMIT_PAYOUT_REQUEST", 8), positiveIntEnv("RATE_LIMIT_PAYOUT_REQUEST_WINDOW_MS", 10 * 60_000, 86_400_000)), validate(emptyBodySchema), a(payouts.requestPayout));
r.get("/host/reviews", authenticate, hostOnly, a(host.listReviews));

// Platform administration lives on the isolated console router.

// ---- Uploads (Cloudinary in production; local /uploads when Cloudinary is unset in development)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_UPLOAD_TYPES[file.mimetype]) cb(null, true);
    else cb(null, false);
  },
});
r.post("/upload", authenticate, hostOnly, rateLimit("upload", positiveIntEnv("RATE_LIMIT_UPLOAD", 30), positiveIntEnv("RATE_LIMIT_UPLOAD_WINDOW_MS", 10 * 60_000, 86_400_000)), upload.single("file"), a(uploads.uploadImage));
r.post("/account/photo", authenticate, rateLimit("account-photo", positiveIntEnv("RATE_LIMIT_ACCOUNT_PHOTO", 10), positiveIntEnv("RATE_LIMIT_ACCOUNT_PHOTO_WINDOW_MS", 10 * 60_000, 86_400_000)), upload.single("file"), a(account.photo));
r.post("/support/evidence", authenticate, rateLimit("support-evidence", positiveIntEnv("RATE_LIMIT_SUPPORT_EVIDENCE", 20), positiveIntEnv("RATE_LIMIT_SUPPORT_EVIDENCE_WINDOW_MS", 10 * 60_000, 86_400_000)), upload.single("file"), a(support.evidence));

export default r;
