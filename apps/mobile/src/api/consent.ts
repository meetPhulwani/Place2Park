import type { ApiClient } from "./client";

export type ConsentKind = "TERMS" | "PRIVACY";

export interface ConsentItem {
  status: "accepted" | "withdrawn" | "action_required";
  updatedAt: string | null;
}

export interface ConsentRecord {
  terms: ConsentItem;
  privacy: ConsentItem;
  canBook: boolean;
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : null;
}

function item(value: unknown): ConsentItem | null {
  const row = record(value);
  if (!row) return null;
  if (row.status !== "accepted" && row.status !== "withdrawn" && row.status !== "action_required") return null;
  return { status: row.status, updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : null };
}

export function parseConsent(value: unknown): ConsentRecord | null {
  const row = record(value);
  const terms = item(row?.terms);
  const privacy = item(row?.privacy);
  if (!row || !terms || !privacy) return null;
  return { terms, privacy, canBook: row.canBook === true };
}

export async function fetchConsent(client: ApiClient) {
  const data = await client.request<unknown>("/account/consent");
  const parsed = parseConsent(data);
  if (!parsed) throw new Error("Consent preferences could not be read.");
  return parsed;
}

export async function acceptConsent(client: ApiClient, type: ConsentKind) {
  const data = await client.request<unknown>("/account/consent/accept", { method: "POST", body: { type } });
  const parsed = parseConsent(data);
  if (!parsed) throw new Error("Consent preferences could not be read.");
  return parsed;
}

export async function withdrawConsent(client: ApiClient, type: ConsentKind) {
  const data = await client.request<unknown>("/account/consent/withdraw", { method: "POST", body: { type } });
  const parsed = parseConsent(data);
  if (!parsed) throw new Error("Consent preferences could not be read.");
  return parsed;
}
