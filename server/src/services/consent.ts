import mongoose from "mongoose";
import { ConsentEvent } from "../models/ConsentEvent.js";
import { ApiError } from "../middleware/error.js";

/** Published "Last updated" date on the current Terms and Privacy pages. */
export const CURRENT_TERMS_VERSION = "2026-11-14";
export const CURRENT_PRIVACY_VERSION = "2026-11-14";

export const CONSENT_REQUIRED_MESSAGE =
  "To book a parking space, please review and accept both the Terms & Conditions and Privacy Policy.";

export type ConsentType = "TERMS" | "PRIVACY";
export type ConsentAction = "ACCEPTED" | "WITHDRAWN";
export type ConsentSource = "registration" | "google-registration" | "settings";
export type ConsentStatus = "accepted" | "withdrawn" | "action_required";

const VERSIONS: Record<ConsentType, string> = {
  TERMS: CURRENT_TERMS_VERSION,
  PRIVACY: CURRENT_PRIVACY_VERSION,
};

type StoredEvent = {
  type: ConsentType;
  documentVersion: string;
  action: ConsentAction;
  source: ConsentSource;
  createdAt: Date;
};

function versionFor(type: ConsentType) {
  return VERSIONS[type];
}

function statusFor(events: StoredEvent[], type: ConsentType): { status: ConsentStatus; updatedAt: string | null; acceptedVersion: string | null } {
  const latest = [...events].reverse().find((event) => event.type === type);
  if (!latest) return { status: "action_required", updatedAt: null, acceptedVersion: null };
  const updatedAt = latest.createdAt.toISOString();
  if (latest.action === "WITHDRAWN") return { status: "withdrawn", updatedAt, acceptedVersion: null };
  if (latest.documentVersion !== versionFor(type)) return { status: "action_required", updatedAt, acceptedVersion: latest.documentVersion };
  return { status: "accepted", updatedAt, acceptedVersion: latest.documentVersion };
}

async function eventsFor(userId: string) {
  if (!mongoose.isValidObjectId(userId)) return [];
  const rows = await ConsentEvent.find({ userId }).sort({ createdAt: 1 }).lean();
  return rows.map((row) => ({
    type: row.type as ConsentType,
    documentVersion: row.documentVersion,
    action: row.action as ConsentAction,
    source: row.source as ConsentSource,
    createdAt: row.createdAt ?? new Date(0),
  }));
}

export async function consentView(userId: string) {
  const events = await eventsFor(userId);
  const terms = statusFor(events, "TERMS");
  const privacy = statusFor(events, "PRIVACY");
  return {
    documents: { terms: CURRENT_TERMS_VERSION, privacy: CURRENT_PRIVACY_VERSION },
    terms,
    privacy,
    canBook: terms.status === "accepted" && privacy.status === "accepted",
  };
}

/** Append-only consent record for the operator console. Account holders do not receive this list. */
export async function adminConsentLog(userId: string) {
  const events = await eventsFor(userId);
  return events.map((event) => ({
    type: event.type,
    action: event.action,
    documentVersion: event.documentVersion,
    source: event.source,
    createdAt: event.createdAt.toISOString(),
  }));
}

export async function assertCanBook(userId: string) {
  const view = await consentView(userId);
  if (view.canBook) return;
  const missing = [
    view.terms.status === "accepted" ? null : "TERMS",
    view.privacy.status === "accepted" ? null : "PRIVACY",
  ].filter((item): item is ConsentType => item !== null);
  throw new ApiError(403, CONSENT_REQUIRED_MESSAGE, "CONSENT_REQUIRED", { missing });
}

async function appendEvent(userId: string, type: ConsentType, action: ConsentAction, source: ConsentSource) {
  const events = await eventsFor(userId);
  const latest = [...events].reverse().find((event) => event.type === type);
  const version = versionFor(type);
  const same =
    latest &&
    latest.action === action &&
    (action === "WITHDRAWN" || latest.documentVersion === version);
  if (same) return consentView(userId);
  if (action === "WITHDRAWN" && (!latest || latest.action !== "ACCEPTED" || latest.documentVersion !== version)) {
    return consentView(userId);
  }
  await ConsentEvent.create({ userId, type, documentVersion: version, action, source });
  return consentView(userId);
}

export function acceptConsent(userId: string, type: ConsentType, source: ConsentSource) {
  return appendEvent(userId, type, "ACCEPTED", source);
}

export function withdrawConsent(userId: string, type: ConsentType) {
  return appendEvent(userId, type, "WITHDRAWN", "settings");
}

export async function recordRegistrationConsent(userId: string, source: "registration" | "google-registration") {
  await acceptConsent(userId, "TERMS", source);
  await acceptConsent(userId, "PRIVACY", source);
}

export function consentGranted(input: { acceptTerms?: unknown; acceptPrivacy?: unknown }) {
  return input.acceptTerms === true && input.acceptPrivacy === true;
}
